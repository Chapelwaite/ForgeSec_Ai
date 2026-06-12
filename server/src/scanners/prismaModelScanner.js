'use strict';

const { SENSITIVE_FIELDS, OWNERSHIP_FIELDS } = require('./securityVocab');

// Parse a schema.prisma file into model descriptors. This is a focused parser
// (not the full Prisma grammar) that handles `model X { ... }` blocks well
// enough for security mapping.
function scanPrismaModels(content, filePath) {
  const models = [];
  const modelRe = /model\s+(\w+)\s*\{([\s\S]*?)\}/g;
  let m;
  while ((m = modelRe.exec(content))) {
    const name = m[1];
    const body = m[2];
    const fields = [];
    const relations = [];

    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('//') || line.startsWith('@@')) continue;
      const fieldMatch = line.match(/^(\w+)\s+([A-Za-z0-9_]+)(\[\])?(\?)?(.*)$/);
      if (!fieldMatch) continue;
      const [, fieldName, fieldType, isList, isOptional, rest] = fieldMatch;
      const isRelation = /@relation/.test(rest) || /^[A-Z]/.test(fieldType) && !isScalar(fieldType);

      const field = {
        name: fieldName,
        type: fieldType + (isList ? '[]' : ''),
        optional: !!isOptional,
        isId: /@id\b/.test(rest),
        isUnique: /@unique\b/.test(rest),
        attributes: rest.trim() || null,
      };
      fields.push(field);
      if (isRelation) {
        relations.push({ name: fieldName, type: fieldType + (isList ? '[]' : '') });
      }
    }

    const fieldNames = fields.map((f) => f.name);
    const sensitiveFields = fieldNames.filter((f) =>
      SENSITIVE_FIELDS.some((s) => f.toLowerCase() === s.toLowerCase())
    );
    const ownershipFields = fieldNames.filter((f) =>
      OWNERSHIP_FIELDS.some((s) => f.toLowerCase() === s.toLowerCase())
    );

    models.push({
      name,
      source: 'PRISMA',
      filePath,
      fields,
      relations,
      sensitiveFields,
      ownershipFields,
    });
  }
  return models;
}

function isScalar(type) {
  return ['String', 'Int', 'BigInt', 'Float', 'Decimal', 'Boolean', 'DateTime', 'Json', 'Bytes'].includes(
    type
  );
}

module.exports = { scanPrismaModels };
