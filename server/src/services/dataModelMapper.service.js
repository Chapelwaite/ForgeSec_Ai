'use strict';

const prisma = require('../config/prisma');
const { scanPrismaModels } = require('../scanners/prismaModelScanner');

// Map data models from a project's schema files into DataModel rows.
async function mapDataModels({ project, files }) {
  const models = [];
  for (const file of files) {
    if (file.language === 'prisma' || /schema\.prisma$/.test(file.path)) {
      models.push(...scanPrismaModels(file.content, file.path));
    }
  }

  await prisma.dataModel.deleteMany({ where: { projectId: project.id } });
  const created = [];
  for (const m of models) {
    // eslint-disable-next-line no-await-in-loop
    const row = await prisma.dataModel.create({
      data: {
        workspaceId: project.workspaceId,
        projectId: project.id,
        name: m.name,
        source: m.source || 'UNKNOWN',
        filePath: m.filePath,
        fields: m.fields || [],
        relations: m.relations || [],
        ownershipFields: m.ownershipFields || [],
        sensitiveFields: m.sensitiveFields || [],
      },
    });
    created.push(row);
  }
  return created;
}

module.exports = { mapDataModels };
