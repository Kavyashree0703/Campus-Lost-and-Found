const express = require('express');
const Item = require('../models/Item');
const Message = require('../models/Message');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

// GET /api/items — get all with filters
router.get('/', async (req, res) => {
  try {
    const {
      type, category, status = 'active', search,
      page = 1, limit = 12, sortBy = '-createdAt'
    } = req.query;

    const query = { status };
    if (type && ['lost', 'found'].includes(type)) query.type = type;
    if (category) query.category = category;
    if (search) query.$text = { $search: search };

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Item.countDocuments(query);

    const items = await Item.find(query)
      .populate('postedBy', 'name email phone studentId department')
      .sort(sortBy)
      .skip(skip)
      .limit(parseInt(limit));

    res.json({
      success: true,
      data: items,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / parseInt(limit)),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching items' });
  }
});

// GET /api/items/stats/summary
router.get('/stats/summary', async (req, res) => {
  try {
    const [totalLost, totalFound, resolved] = await Promise.all([
      Item.countDocuments({ type: 'lost', status: 'active' }),
      Item.countDocuments({ type: 'found', status: 'active' }),
      Item.countDocuments({ status: 'resolved' })
    ]);
    res.json({ success: true, data: { totalLost, totalFound, resolved } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching stats' });
  }
});

// GET /api/items/matches/:id — smart matching
router.get('/matches/:id', protect, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    const oppositeType = item.type === 'lost' ? 'found' : 'lost';

    const matches = await Item.find({
      type: oppositeType,
      status: 'active',
      _id: { $ne: item._id },
      $or: [
        { category: item.category },
        { $text: { $search: item.title + ' ' + item.description } }
      ]
    })
    .populate('postedBy', 'name email phone studentId')
    .limit(10)
    .sort('-createdAt');

    const scoredMatches = matches.map(match => {
      let score = 0;
      if (match.category === item.category) score += 40;
      if (match.color && item.color &&
          match.color.toLowerCase() === item.color.toLowerCase()) score += 20;
      if (match.brand && item.brand &&
          match.brand.toLowerCase() === item.brand.toLowerCase()) score += 20;
      if (match.location.toLowerCase().includes(item.location.toLowerCase()) ||
          item.location.toLowerCase().includes(match.location.toLowerCase())) score += 20;
      return { ...match.toObject(), matchScore: score };
    });

    scoredMatches.sort((a, b) => b.matchScore - a.matchScore);
    res.json({ success: true, data: scoredMatches });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error finding matches' });
  }
});

// GET /api/items/:id — single item
router.get('/:id', async (req, res) => {
  try {
    const item = await Item.findById(req.params.id)
      .populate('postedBy', 'name email phone studentId department');
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    await Item.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching item' });
  }
});

// POST /api/items — create item
router.post('/', protect, upload.array('images', 5), async (req, res) => {
  try {
    const {
      type, title, description, category, location,
      date, color, brand, contactPreference, reward, tags
    } = req.body;

    const images = req.files ? req.files.map(f => `/uploads/${f.filename}`) : [];
    const processedTags = tags
      ? (Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim()))
      : [];

    const item = await Item.create({
      type, title, description, category, location,
      date: date || new Date(),
      color, brand, contactPreference, reward,
      tags: processedTags, images,
      postedBy: req.user._id
    });

    await item.populate('postedBy', 'name email phone studentId');

    res.status(201).json({
      success: true,
      message: `${type} item reported successfully`,
      data: item
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: messages[0] });
    }
    res.status(500).json({ success: false, message: 'Error creating item' });
  }
});

// PUT /api/items/:id — update item
router.put('/:id', protect, upload.array('images', 5), async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    if (item.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const updates = { ...req.body };
    if (req.files && req.files.length > 0) {
      updates.images = [...(item.images || []), ...req.files.map(f => `/uploads/${f.filename}`)];
    }

    const updated = await Item.findByIdAndUpdate(req.params.id, updates, {
      new: true, runValidators: true
    }).populate('postedBy', 'name email phone studentId');

    res.json({ success: true, message: 'Item updated', data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error updating item' });
  }
});

// PATCH /api/items/:id/status
router.patch('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    if (item.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    item.status = status;
    await item.save();
    res.json({ success: true, message: `Item marked as ${status}`, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error updating status' });
  }
});

// DELETE /api/items/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    if (item.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await item.deleteOne();
    res.json({ success: true, message: 'Item deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting item' });
  }
});

// POST /api/items/:id/contact
router.post('/:id/contact', protect, async (req, res) => {
  try {
    const { message } = req.body;
    const item = await Item.findById(req.params.id).populate('postedBy', 'name email');
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    if (item.postedBy._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot contact yourself' });
    }

    const msg = await Message.create({
      item: item._id,
      sender: req.user._id,
      recipient: item.postedBy._id,
      message
    });

    res.status(201).json({ success: true, message: 'Message sent successfully', data: msg });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error sending message' });
  }
});

module.exports = router;