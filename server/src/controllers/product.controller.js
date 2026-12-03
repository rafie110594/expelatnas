// ============================================================
// Controller produk toko
// ============================================================
const productService = require('../services/product.service');

const q = (req) => (req.validated && req.validated.query) || req.query || {};
const body = (req) => req.body || {};

async function list(req, res, next) {
  try {
    res.json({ success: true, data: await productService.listPublic(q(req)) });
  } catch (err) {
    next(err);
  }
}

async function listAdmin(req, res, next) {
  try {
    res.json({ success: true, data: await productService.listAdmin(q(req)) });
  } catch (err) {
    next(err);
  }
}

async function detail(req, res, next) {
  try {
    res.json({ success: true, data: await productService.detail(req.params.id, req.auth) });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const item = await productService.create(body(req), req.files, req.auth);
    res.status(201).json({ success: true, message: 'Produk dibuat', data: item });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const item = await productService.update(req.params.id, body(req), req.files, req.auth);
    res.json({ success: true, message: 'Produk diperbarui', data: item });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await productService.remove(req.params.id, req.auth);
    res.json({ success: true, message: 'Produk dihapus', data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, listAdmin, detail, create, update, remove };
