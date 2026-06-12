'use strict';

const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const { parsePagination, buildMeta } = require('../utils/pagination');

const list = asyncHandler(async (req, res) => {
  const { skip, take, page, pageSize } = parsePagination(req.query, { defaultPageSize: 50 });
  const { items, total } = await audit.list(req.workspaceId, { skip, take });
  res.json({ items, meta: buildMeta({ page, pageSize, total }) });
});

module.exports = { list };
