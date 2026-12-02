// friends.js - friends and visiting (Phase 1, Step 7).
//
// Players add each other with friend codes (up to 5 friends each).
// Both sides must say yes. For a child account, the parent says yes for
// that side, whether the child sent the request or received it.
// Friends can visit each other's settlement (look only, no changes) and see
// the Bible history each other has discovered. There is no chat.

const FRIEND_LIMIT = 5;

module.exports = function friends(app, { pool, getUser, wrap, requireLogin, tooMany, game, learning, story, publicGame }) {
  const nameOf = (u) => u.display_name;

  // Every link (any status) that involves this user, with the other person's details.
  async function linksFor(uid) {
    const r = await pool.query(
      `SELECT f.*, o.id AS other_id, o.display_name AS other_name, o.friend_code AS other_code,
              o.account_type AS other_type, (f.from_id = $1) AS mine
         FROM friendships f
         JOIN users o ON o.id = CASE WHEN f.from_id = $1 THEN f.to_id ELSE f.from_id END
        WHERE f.from_id = $1 OR f.to_id = $1
        ORDER BY f.created_at`, [uid]);
    return r.rows;
  }

  async function countLinks(uid) {
    const r = await pool.query('SELECT count(*)::int AS n FROM friendships WHERE from_id=$1 OR to_id=$1', [uid]);
    return r.rows[0].n;
  }

  async function settlementOf(uid) {
    const r = await pool.query('SELECT * FROM settlements WHERE user_id=$1', [uid]);
    const row = r.rows[0];
    if (!row || !row.data || !row.data.game) return null;
    game.migrate(row.data.game); // in memory only; a visit never saves anything
    return row;
  }

  function storyTitle(g) {
    const s = g.story && story.byId[g.story.stage];
    return s ? s.title : null;
  }

  function card(row) {
    if (!row) return { settlement: null };
    const g = row.data.game;
    const cal = game.calendar(g.day, g.climate);
    return {
      settlement: row.name,
      year: cal.year,
      people: (g.households || []).reduce((n, h) => n + (h.members ? h.members.length : 0), 0),
      chapter: storyTitle(g),
      ...learning.summary(g),
      score: game.scoreOf(g).total,
      best: (g.best && g.best.score) || 0,
      stars: game.scoreOf(g).stars,
      maxStars: game.scoreOf(g).maxStars,
      badges: Object.keys(g.badges || {}).length,
      difficulty: g.difficulty || 'normal',
    };
  }

  // The list for the Friends page.
  app.get('/api/friends', requireLogin, wrap(async (req, res) => {
    const me = await getUser(req.session.userId);
    const isChild = me.account_type === 'child';
    const links = await linksFor(me.id);
    const friends = [], incoming = [], outgoing = [];
    for (const l of links) {
      const base = { id: l.id, name: l.other_name };
      if (l.from_ok && l.to_ok) {
        friends.push({ ...base, userId: l.other_id, code: l.other_code, since: l.created_at,
          ...card(await settlementOf(l.other_id)) });
      } else if (l.mine) {
        outgoing.push({ ...base, waitingFor: !l.from_ok ? 'your parent' : `${l.other_name}${l.other_type === 'child' ? "'s parent" : ''}` });
      } else {
        // Sent to me. An adult can accept; a child waits for their parent.
        if (!l.from_ok) continue; // the sender's parent hasn't approved yet; don't show it
        incoming.push({ ...base, canAccept: !isChild && !l.to_ok, waitingFor: isChild ? 'your parent' : null });
      }
    }
    res.json({ code: me.friend_code, limit: FRIEND_LIMIT, used: links.length, isChild, friends, incoming, outgoing });
  }));

  // Add a friend by code.
  app.post('/api/friends', requireLogin, wrap(async (req, res) => {
    const me = await getUser(req.session.userId);
    if (tooMany(`friend:${me.id}`, 15, 60 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many tries. Wait an hour and try again.' });
    }
    const code = String(req.body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 8) return res.status(400).json({ error: 'A friend code has 8 letters and numbers, like ABCD-2345.' });
    const formatted = code.slice(0, 4) + '-' + code.slice(4);
    const r = await pool.query('SELECT * FROM users WHERE friend_code=$1', [formatted]);
    const them = r.rows[0];
    if (!them) return res.status(404).json({ error: 'No player has that friend code. Check it and try again.' });
    if (them.id === me.id) return res.status(400).json({ error: "That's your own friend code." });

    const existing = await pool.query(
      'SELECT * FROM friendships WHERE (from_id=$1 AND to_id=$2) OR (from_id=$2 AND to_id=$1)', [me.id, them.id]);
    if (existing.rowCount) {
      const l = existing.rows[0];
      // They already asked me: adding their code accepts it (an adult's yes; a child's parent still decides).
      if (l.to_id === me.id && !l.to_ok && me.account_type === 'adult') {
        await pool.query('UPDATE friendships SET to_ok=true WHERE id=$1', [l.id]);
        return res.json({ message: l.from_ok ? `You and ${nameOf(them)} are now friends.` : `Accepted. Waiting for ${nameOf(them)}'s parent.` });
      }
      return res.status(400).json({ error: l.from_ok && l.to_ok ? `${nameOf(them)} is already your friend.` : `There's already a request between you and ${nameOf(them)}.` });
    }
    if (await countLinks(me.id) >= FRIEND_LIMIT) {
      return res.status(400).json({ error: `You can have up to ${FRIEND_LIMIT} friends, counting requests still waiting. Remove one first.` });
    }
    if (await countLinks(them.id) >= FRIEND_LIMIT) {
      return res.status(400).json({ error: `${nameOf(them)} already has ${FRIEND_LIMIT} friends or requests waiting.` });
    }
    await pool.query('INSERT INTO friendships (from_id, to_id, from_ok) VALUES ($1,$2,$3)',
      [me.id, them.id, me.account_type === 'adult']);
    res.json({ message: me.account_type === 'adult'
      ? `Request sent to ${nameOf(them)}.`
      : `Request saved. Your parent needs to approve it in their Family page.` });
  }));

  // An adult accepts a request sent to them.
  app.post('/api/friends/:id/accept', requireLogin, wrap(async (req, res) => {
    const me = await getUser(req.session.userId);
    if (me.account_type !== 'adult') return res.status(403).json({ error: 'Your parent approves friend requests for you.' });
    const r = await pool.query('UPDATE friendships SET to_ok=true WHERE id=$1 AND to_id=$2 AND from_ok RETURNING id', [req.params.id, me.id]);
    if (!r.rowCount) return res.status(404).json({ error: 'That request is gone.' });
    res.json({ ok: true });
  }));

  // Remove a friend, decline a request, or cancel one I sent.
  app.delete('/api/friends/:id', requireLogin, wrap(async (req, res) => {
    const uid = req.session.userId;
    const r = await pool.query(
      `DELETE FROM friendships f USING users a, users b
        WHERE f.id=$1 AND a.id=f.from_id AND b.id=f.to_id
          AND ($2 IN (f.from_id, f.to_id) OR $2 IN (a.parent_id, b.parent_id))
        RETURNING f.id`, [req.params.id, uid]);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found.' });
    res.json({ ok: true });
  }));

  // ---------- parents: approve friends for their children ----------

  app.get('/api/family/friends', requireLogin, wrap(async (req, res) => {
    const uid = req.session.userId;
    const r = await pool.query(
      `SELECT f.*, a.display_name AS from_name, a.parent_id AS from_parent,
              b.display_name AS to_name, b.parent_id AS to_parent
         FROM friendships f JOIN users a ON a.id=f.from_id JOIN users b ON b.id=f.to_id
        WHERE a.parent_id=$1 OR b.parent_id=$1
        ORDER BY f.created_at`, [uid]);
    const approve = [], active = [];
    for (const f of r.rows) {
      // Look at it from my child's side (if both are my children, show it once).
      // (adults have no parent_id, so compare with == null-safe numbers)
      const childIsFrom = f.from_parent === uid;
      const child = childIsFrom ? f.from_name : f.to_name;
      const other = childIsFrom ? f.to_name : f.from_name;
      const mySideOk = childIsFrom ? f.from_ok : f.to_ok;
      if (f.from_ok && f.to_ok) active.push({ id: f.id, child, other });
      else if (!mySideOk && (childIsFrom || f.from_ok)) {
        approve.push({ id: f.id, child, other, sent: childIsFrom });
      } else if (f.from_parent === uid && f.to_parent === uid) {
        approve.push({ id: f.id, child, other, sent: true });
      }
    }
    res.json({ approve, active });
  }));

  app.post('/api/family/friends/:id/approve', requireLogin, wrap(async (req, res) => {
    const uid = req.session.userId;
    const r = await pool.query(
      `UPDATE friendships f SET
          from_ok = f.from_ok OR COALESCE(a.parent_id = $2, false),
          to_ok   = f.to_ok   OR (COALESCE(b.parent_id = $2, false) AND (f.from_ok OR COALESCE(a.parent_id = $2, false)))
         FROM users a, users b
        WHERE f.id=$1 AND a.id=f.from_id AND b.id=f.to_id AND $2 IN (a.parent_id, b.parent_id)
        RETURNING f.from_ok, f.to_ok`, [req.params.id, uid]);
    if (!r.rowCount) return res.status(404).json({ error: 'That request is gone.' });
    const done = r.rows[0].from_ok && r.rows[0].to_ok;
    res.json({ message: done ? 'Approved. They are now friends.' : 'Approved. Now the other player needs to say yes.' });
  }));

  // ---------- visiting ----------

  app.get('/api/visit/:userId', requireLogin, wrap(async (req, res) => {
    const uid = req.session.userId;
    const fid = Number.parseInt(req.params.userId, 10);
    const ok = await pool.query(
      `SELECT 1 FROM friendships WHERE from_ok AND to_ok
          AND ((from_id=$1 AND to_id=$2) OR (from_id=$2 AND to_id=$1))`, [uid, fid]);
    if (!ok.rowCount) return res.status(403).json({ error: 'You can only visit your friends.' });
    const them = await getUser(fid);
    const row = await settlementOf(fid);
    if (!row) return res.status(404).json({ error: `${nameOf(them)} hasn't started a settlement yet.` });
    const mine = await settlementOf(uid);
    const g = row.data.game;
    const pub = publicGame(g, row.data.map);
    delete pub.storyTasks; // their to-do list stays theirs
    res.json({
      name: nameOf(them),
      settlement: { name: row.name, map: row.data.map, game: pub },
      chapter: storyTitle(g),
      profile: { ...learning.profile(g), score: game.scoreOf(g), badges: Object.keys(g.badges || {}), stars: g.stars || {} },
      mine: mine ? learning.summary(mine.data.game) : null,
    });
  }));
};
