const express = require('express');
const db = require('./db');
const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

// Test route
app.get('/api/test', (req, res) => {
  db.query('SELECT 1 + 1 AS result', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Node.js and MySQL are connected!', data: rows });
  });
});

// 1. SIGN-UP ROUTE (Auto-generates anonymous username)
app.post('/api/signup', (req, res) => {
  const { email, student_number, password } = req.body;
  const randomAnon = 'Anon' + Math.floor(1000 + Math.random() * 9000);
  const sql = 'INSERT INTO users (email, student_number, password_hash, anon_username, community_rules_accepted_at) VALUES (?, ?, ?, ?, NOW())';

  db.query(sql, [email, student_number, password, randomAnon], (err) => {
    if (err) {
      console.error('Sign-up error:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Account created successfully!' });
  });
});

// 2. LOG-IN ROUTE (Blocks suspended accounts)
app.post('/api/login', (req, res) => {
  const { identifier, password } = req.body;
  const sql = 'SELECT * FROM users WHERE (email = ? OR student_number = ?) AND password_hash = ?';

  db.query(sql, [identifier, identifier, password], (err, rows) => {
    if (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: err.message });
    }
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Account not found.' });
    }
    if (rows[0].is_suspended) {
      return res.status(403).json({ error: 'Your account is suspended. Please contact the Student Council.' });
    }
    res.json({ message: 'Login successful!', user: rows[0] });
  });
});

// 2B. GET & UPDATE ANONYMOUS PROFILE USERNAME
app.get('/api/users/:id/profile', (req, res) => {
  db.query('SELECT id, anon_username FROM users WHERE id = ?', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  });
});

app.patch('/api/users/:id/profile', (req, res) => {
  const userId = req.params.id;
  const { anon_username } = req.body;

  if (!anon_username || !/^[A-Za-z0-9_]{3,20}$/.test(anon_username)) {
    return res.status(400).json({ error: 'Username must be 3-20 letters, numbers, or underscores.' });
  }

  db.query('UPDATE users SET anon_username = ? WHERE id = ?', [anon_username, userId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Anonymous username updated!', anon_username });
  });
});

// 3. GET ALL COMMUNITIES WITH LIVE MEMBER & POST COUNTS (For Explore page)
app.get('/api/communities', (req, res) => {
  const userId = req.query.user_id || 0;
  const sql = `
    SELECT c.id, c.name, c.description,
      (SELECT COUNT(*) FROM community_memberships WHERE community_id = c.id) AS member_count,
      (SELECT COUNT(*) FROM posts WHERE community_id = c.id AND visibility_status = 'visible') AS post_count,
      (SELECT COUNT(*) FROM community_memberships WHERE community_id = c.id AND user_id = ?) AS is_joined
    FROM communities c
    WHERE c.deleted_at IS NULL
    ORDER BY c.id ASC
  `;

  db.query(sql, [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// 4. GET SINGLE COMMUNITY DETAILS & MEMBER COUNT
app.get('/api/communities/:name', (req, res) => {
  const { name } = req.params;
  const userId = req.query.user_id || 0;

  const sql = `
    SELECT c.*,
      (SELECT COUNT(*) FROM community_memberships WHERE community_id = c.id) AS member_count,
      (SELECT COUNT(*) FROM community_memberships WHERE community_id = c.id AND user_id = ?) AS is_joined
    FROM communities c
    WHERE c.name = ? AND c.deleted_at IS NULL
  `;

  db.query(sql, [userId, name], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length === 0) return res.status(404).json({ error: 'Community not found' });
    res.json(rows[0]);
  });
});

// 5. JOIN OR LEAVE COMMUNITY (TOGGLE)
app.post('/api/communities/:id/join', (req, res) => {
  const communityId = req.params.id;
  const { user_id } = req.body;

  if (!user_id) {
    return res.status(401).json({ error: 'Please log in first to join a community.' });
  }

  const checkSql = 'SELECT * FROM community_memberships WHERE community_id = ? AND user_id = ?';
  db.query(checkSql, [communityId, user_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    if (rows.length > 0) {
      db.query('DELETE FROM community_memberships WHERE community_id = ? AND user_id = ?', [communityId, user_id], (err2) => {
        if (err2) return res.status(500).json({ error: err2.message });
        res.json({ joined: false, message: 'Left community' });
      });
    } else {
      db.query('INSERT INTO community_memberships (community_id, user_id) VALUES (?, ?)', [communityId, user_id], (err2) => {
        if (err2) return res.status(500).json({ error: err2.message });
        res.json({ joined: true, message: 'Joined community!' });
      });
    }
  });
});

// 6. GET POSTS WITH LIVE VOTE SCORES, IMAGES, OFFICIAL REPLIES, & ANONYMOUS AUTHOR
app.get('/api/posts', (req, res) => {
  const communityName = req.query.community;
  const createdBy = req.query.created_by;
  const userId = req.query.user_id || 0;

  let sql = `
    SELECT p.id, p.title, p.content AS text, p.is_pinned, p.concern_status,
      CONCAT('c/', c.name) AS community,
      CONCAT('u/', COALESCE(NULLIF(u.anon_username, ''), CONCAT('Anon', u.id))) AS author,
      TIMESTAMPDIFF(HOUR, p.created_at, NOW()) AS time,
      MAX(pi.image_url) AS image,
      (SELECT content FROM post_comments WHERE post_id = p.id AND comment_type = 'admin_comment' ORDER BY created_at DESC LIMIT 1) AS reply,
      (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', id, 'content', content, 'date', DATE_FORMAT(created_at, '%b %e, %h:%i %p')))
       FROM post_comments WHERE post_id = p.id AND comment_type = 'admin_comment' ORDER BY created_at ASC) AS replies,
      COALESCE(SUM(CASE WHEN pv.vote_type = 'up' THEN 1 WHEN pv.vote_type = 'down' THEN -1 ELSE 0 END), 0) AS score,
      COALESCE(MAX(CASE WHEN pv.user_id = ? AND pv.vote_type = 'up' THEN 1 WHEN pv.user_id = ? AND pv.vote_type = 'down' THEN -1 ELSE 0 END), 0) AS vote
    FROM posts p
    JOIN communities c ON p.community_id = c.id
    JOIN users u ON p.created_by = u.id
    LEFT JOIN post_images pi ON pi.post_id = p.id
    LEFT JOIN post_votes pv ON pv.post_id = p.id
    WHERE p.visibility_status = 'visible'
  `;
  const params = [userId, userId];

  if (communityName) {
    sql += ' AND c.name = ?';
    params.push(communityName);
  }

    if (createdBy) {
    sql += ' AND p.created_by = ?';
    params.push(createdBy);
  } else {
    sql += " AND COALESCE(LOWER(TRIM(p.concern_status)), '') NOT IN ('resolved', 'resolves', 'completed')";
  }

  sql += ' GROUP BY p.id ORDER BY p.is_pinned DESC, p.created_at DESC';

  db.query(sql, params, (err, rows) => {
    if (err) {
      console.error('GET /api/posts error:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// 7. CREATE NEW POST
app.post('/api/posts', (req, res) => {
  const { community_name, created_by, title, content, image } = req.body;

  if (!created_by) {
    return res.status(401).json({ error: 'Please log in first to post a concern.' });
  }
  if (!title || title.trim() === '') {
    return res.status(400).json({ error: 'Title is required.' });
  }

  db.query('SELECT is_suspended FROM users WHERE id = ?', [created_by], (uErr, uRows) => {
    if (uErr) return res.status(500).json({ error: uErr.message });
    if (uRows.length > 0 && uRows[0].is_suspended) {
      return res.status(403).json({ error: 'Suspended accounts cannot post concerns.' });
    }

    db.query('SELECT id FROM communities WHERE name = ? LIMIT 1', [community_name || 'Facilities'], (err, cRows) => {
      if (err) return res.status(500).json({ error: err.message });
      const communityId = cRows.length > 0 ? cRows[0].id : 1;

      const sql = 'INSERT INTO posts (community_id, created_by, title, content) VALUES (?, ?, ?, ?)';
      db.query(sql, [communityId, created_by, title.trim(), content || ''], (err2, result) => {
        if (err2) {
          console.error('Create post error:', err2);
          return res.status(500).json({ error: err2.message });
        }

        const newPostId = result.insertId;

        if (image) {
          db.query('INSERT INTO post_images (post_id, image_url) VALUES (?, ?)', [newPostId, image], (err3) => {
            if (err3) console.error('Image save warning:', err3.message);
            return res.json({ message: 'Post and image created!', id: newPostId });
          });
        } else {
          res.json({ message: 'Post created!', id: newPostId });
        }
      });
    });
  });
});

// 8. VOTE ON POST
app.post('/api/posts/:id/vote', (req, res) => {
  const postId = req.params.id;
  const { user_id, vote_type } = req.body;

  if (!user_id) {
    return res.status(401).json({ error: 'Please log in first to vote.' });
  }

  if (vote_type === 'none') {
    db.query('DELETE FROM post_votes WHERE post_id = ? AND user_id = ?', [postId, user_id], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Vote removed' });
    });
  } else {
    const sql = `
      INSERT INTO post_votes (user_id, post_id, vote_type)
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE vote_type = VALUES(vote_type)
    `;
    db.query(sql, [user_id, postId, vote_type], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Vote saved' });
    });
  }
});

// 9. LOG POST SHARE
app.post('/api/posts/:id/share', (req, res) => {
  const postId = req.params.id;
  const { user_id } = req.body;
  if (!user_id) return res.status(200).json({ message: 'Guest share' });

  db.query('INSERT INTO post_shares (user_id, post_id) VALUES (?, ?)', [user_id, postId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Share recorded' });
  });
});

// 10. ADMIN: GET ALL CONCERNS & ANNOUNCEMENTS
app.get('/api/admin/overview', (req, res) => {
    const concernsSql = `
    SELECT p.id, c.name AS category, p.title, p.content AS text,
      u.email AS author, u.student_number AS studentNo,
      TIMESTAMPDIFF(HOUR, p.created_at, NOW()) AS time,
      p.concern_status, p.visibility_status, p.is_pinned AS pinned,
      COALESCE(SUM(CASE WHEN pv.vote_type = 'up' THEN 1 ELSE 0 END), 0) AS agree,
      (SELECT content FROM post_comments WHERE post_id = p.id AND comment_type = 'admin_comment' ORDER BY created_at DESC LIMIT 1) AS reply,
      (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', id, 'content', content, 'date', DATE_FORMAT(created_at, '%b %e, %h:%i %p')))
       FROM post_comments WHERE post_id = p.id AND comment_type = 'admin_comment' ORDER BY created_at ASC) AS replies
    FROM posts p
    JOIN communities c ON p.community_id = c.id
    JOIN users u ON p.created_by = u.id
    LEFT JOIN post_votes pv ON pv.post_id = p.id
    GROUP BY p.id
    ORDER BY p.is_pinned DESC, p.created_at DESC
  `;
  const announcementsSql = `
    SELECT id, admin_id, title, content AS text, DATE_FORMAT(created_at, '%b %e, %Y') AS date
    FROM admin_announcement
    ORDER BY created_at DESC
  `;

  db.query(concernsSql, (err, concerns) => {
    if (err) return res.status(500).json({ error: err.message });
    db.query(announcementsSql, (err2, announcements) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({ concerns, announcements });
    });
  });
});

// 11. ADMIN: CREATE ANNOUNCEMENT
app.post('/api/admin/announcements', (req, res) => {
  const { admin_id, title, content } = req.body;
  if (!title || !content) return res.status(400).json({ error: 'Title and content are required.' });

  const findAdminSql = admin_id
    ? 'SELECT id FROM users WHERE id = ? LIMIT 1'
    : "SELECT id FROM users WHERE role = 'admin' LIMIT 1";

  db.query(findAdminSql, admin_id ? [admin_id] : [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length === 0) {
      db.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1", (err2, adminRows) => {
        if (err2) return res.status(500).json({ error: err2.message });
        if (adminRows.length === 0) {
          return res.status(400).json({ error: 'No admin account found in users table.' });
        }
        insertAnnouncement(adminRows[0].id);
      });
    } else {
      insertAnnouncement(rows[0].id);
    }
  });

  function insertAnnouncement(validAdminId) {
    const sql = 'INSERT INTO admin_announcement (admin_id, title, content) VALUES (?, ?, ?)';
    db.query(sql, [validAdminId, title.trim(), content.trim()], (err3, result) => {
      if (err3) {
        console.error('Announcement insert error:', err3);
        return res.status(500).json({ error: err3.message });
      }
      res.json({ message: 'Announcement posted!', id: result.insertId });
    });
  }
});

// 12. ADMIN: DELETE ANNOUNCEMENT
app.delete('/api/admin/announcements/:id', (req, res) => {
  db.query('DELETE FROM admin_announcement WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Announcement deleted.' });
  });
});

// 13. ADMIN: UPDATE CONCERN STATUS, PIN, OR VISIBILITY
app.patch('/api/admin/concerns/:id', (req, res) => {
  const postId = req.params.id;
  const { concern_status, is_pinned, visibility_status } = req.body;
  const updates = [];
  const params = [];

  if (concern_status !== undefined) {
    updates.push('concern_status = ?');
    params.push(concern_status);
  }
  if (is_pinned !== undefined) {
    updates.push('is_pinned = ?');
    updates.push(is_pinned ? 'pinned_at = NOW()' : 'pinned_at = NULL');
    params.push(is_pinned ? 1 : 0);
  }
  if (visibility_status !== undefined) {
    updates.push('visibility_status = ?');
    params.push(visibility_status);
  }
  if (updates.length === 0) return res.json({ message: 'Nothing to update' });

  params.push(postId);
  const sql = `UPDATE posts SET ${updates.join(', ')} WHERE id = ?`;
  db.query(sql, params, (err) => {
    if (err) {
      console.error('Update concern error:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Concern updated!' });
  });
});

// 14. ADMIN: ADD OFFICIAL REPLY TO POST_COMMENTS (SUPPORTS MULTIPLE REPLIES)
app.post('/api/admin/concerns/:id/reply', (req, res) => {
  const postId = req.params.id;
  const { admin_id, content } = req.body;
  if (!admin_id) return res.status(401).json({ error: 'Admin login required.' });
  if (!content || content.trim() === '') return res.status(400).json({ error: 'Reply cannot be empty.' });

  const sql = "INSERT INTO post_comments (post_id, admin_id, content, comment_type) VALUES (?, ?, ?, 'admin_comment')";
  db.query(sql, [postId, admin_id, content.trim()], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Official reply added!' });
  });
});

// 14B. ADMIN: DELETE A SPECIFIC OFFICIAL REPLY
app.delete('/api/admin/replies/:commentId', (req, res) => {
  db.query("DELETE FROM post_comments WHERE id = ? AND comment_type = 'admin_comment'", [req.params.commentId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Reply deleted.' });
  });
});


// 15. ADMIN: DELETE CONCERN PERMANENTLY
app.delete('/api/admin/concerns/:id', (req, res) => {
  db.query('DELETE FROM posts WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Concern deleted.' });
  });
});

// 16. ADMIN: GET ALL STUDENTS
app.get('/api/admin/students', (req, res) => {
  const sql = "SELECT id, email, student_number AS studentNo, is_suspended, suspension_reason, DATE_FORMAT(created_at, '%b %e, %Y') AS joined FROM users WHERE role = 'student' ORDER BY created_at DESC";
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// 17. ADMIN: SUSPEND OR RESTORE STUDENT
app.patch('/api/admin/students/:id/suspend', (req, res) => {
  const studentId = req.params.id;
  const { is_suspended, reason, admin_id } = req.body;
  const sql = is_suspended
    ? 'UPDATE users SET is_suspended = 1, suspension_reason = ?, suspended_at = NOW(), suspended_by = ? WHERE id = ?'
    : 'UPDATE users SET is_suspended = 0, suspension_reason = NULL, suspended_at = NULL, suspended_by = NULL WHERE id = ?';
  const params = is_suspended ? [reason || 'Violated community guidelines', admin_id || null, studentId] : [studentId];

  db.query(sql, params, (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: is_suspended ? 'Student suspended.' : 'Student restored.' });
  });
});

// 18. PUBLIC: GET ALL ANNOUNCEMENTS FOR STUDENTS
app.get('/api/announcements', (req, res) => {
  const sql = `
    SELECT id, title, content AS text, DATE_FORMAT(created_at, '%b %e, %Y') AS date
    FROM admin_announcement
    ORDER BY created_at DESC
  `;
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.listen(3000, () => {
  console.log('Server running at http://localhost:3000');
});