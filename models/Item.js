const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['lost', 'found'],
    required: [true, 'Item type is required']
  },
  title: {
    type: String,
    required: [true, 'Item title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: [
      'Electronics', 'Clothing', 'Accessories', 'Books/Stationery',
      'ID/Cards', 'Keys', 'Bag/Backpack', 'Sports Equipment',
      'Jewelry', 'Other'
    ]
  },
  location: {
    type: String,
    required: [true, 'Location is required'],
    trim: true
  },
  date: {
    type: Date,
    required: [true, 'Date is required'],
    default: Date.now
  },
  images: [{
    type: String
  }],
  color: {
    type: String,
    trim: true
  },
  brand: {
    type: String,
    trim: true
  },
  postedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'resolved', 'expired'],
    default: 'active'
  },
  matchedWith: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Item',
    default: null
  },
  contactPreference: {
    type: String,
    enum: ['email', 'phone', 'both'],
    default: 'email'
  },
  reward: {
    type: String,
    trim: true,
    default: null
  },
  tags: [{
    type: String,
    lowercase: true,
    trim: true
  }],
  views: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Text index for search
itemSchema.index({
  title: 'text',
  description: 'text',
  location: 'text',
  category: 'text',
  tags: 'text'
});

// Index for performance
itemSchema.index({ type: 1, status: 1, createdAt: -1 });
itemSchema.index({ postedBy: 1 });

module.exports = mongoose.model('Item', itemSchema);