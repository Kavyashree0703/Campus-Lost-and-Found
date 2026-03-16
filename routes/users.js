const express = require('express');
const User = require('../models/User');
const Item = require('../models/Item');
const Message = require('../models/Message');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/dashboard
router.get('/dashboard', protect, async (req, res) => {
  try {
    const userId = req.user._id;

    const [lostItems, foundItems, resolvedItems, messages] = await Promise.all([
      Item.find({ postedBy: userId, type: 'lost', status: 'active' }).sort('-createdAt').limit(5),
      Item.find({ postedBy: userId, type: 'found', status: 'active' }).sort('-createdAt').limit(5),
      Item.find({ postedBy: userId, status: 'resolved' }).sort('-updatedAt').limit(5),
      Message.find({ recipient: userId, isRead: false })
        .populate('sender', 'name email')
        .populate('item', 'title type')
        .sort('-createdAt')
        .limit(10)
    ]);

    const stats = {
      totalLost: await Item.countDocuments({ postedBy: userId, type: 'lost' }),
      totalFound: await Item.countDocuments({ postedBy: userId, type: 'found' }),
      totalResolved: await Item.countDocuments({ postedBy: userId, status: 'resolved' }),
      unreadMessages: await Message.countDocuments({ recipient: userId, isRead: false })
    };

    res.json({
      success: true,
      data: { stats, lostItems, foundItems, resolvedItems, messages }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching dashboard' });
  }
});

// GET /api/users/my-items
router.get('/my-items', protect, async (req, res) => {
  try {
    const { type, status } = req.query;
    const query = { postedBy: req.user._id };
    if (type) query.type = type;
    if (status) query.status = status;

    const items = await Item.find(query).sort('-createdAt');
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching your items' });
  }
});

// GET /api/users/messages
router.get('/messages', protect, async (req, res) => {
  try {
    const messages = await Message.find({ recipient: req.user._id })
      .populate('sender', 'name email studentId')
      .populate('item', 'title type category')
      .sort('-createdAt');

    await Message.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true }
    );

    res.json({ success: true, data: messages });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching messages' });
  }
});

// GET /api/users — admin only
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const users = await User.find().sort('-createdAt');
    res.json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching users' });
  }
});

module.exports = router;