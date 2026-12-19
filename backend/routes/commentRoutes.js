const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");

const {
  getComments,
  addComment,
  deleteComment,
} = require("../controllers/commentController");

router.use(authMiddleware);

// Comments of one task or project.
router.get("/:targetType/:targetId", getComments);
router.post("/:targetType/:targetId", addComment);

// Delete one comment.
router.delete("/:id", deleteComment);

module.exports = router;