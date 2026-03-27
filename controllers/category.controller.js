// controllers/category.controller.js
const { prisma } = require("../prisma/prisma.client");

const getAllCategories = async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      include: {
        children: true,
        _count: {
          select: { devices: true },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    res.json(categories);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error fetching categories", error: error.message });
  }
};

const createCategory = async (req, res) => {
  try {
    const category = await prisma.category.create({
      data: req.body,
    });

    res.status(201).json(category);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error creating category", error: error.message });
  }
};

const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const category = await prisma.category.update({
      where: { id },
      data: req.body,
    });

    res.json(category);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error updating category", error: error.message });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if category has devices
    const deviceCount = await prisma.device.count({
      where: { categoryId: id },
    });

    if (deviceCount > 0) {
      return res.status(400).json({
        message: "Cannot delete category with associated devices",
      });
    }

    await prisma.category.delete({
      where: { id },
    });

    res.json({ message: "Category deleted successfully" });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error deleting category", error: error.message });
  }
};

module.exports = {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
