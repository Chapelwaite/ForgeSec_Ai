'use strict';

const prisma = require('../config/prisma');
const logger = require('../config/logger');
const projectImport = require('../services/projectImport.service');

const log = logger.child('import.worker');

// data: { projectId, zipPath?, token? }
async function runImportJob(data) {
  const project = await prisma.project.findUnique({ where: { id: data.projectId } });
  if (!project) throw new Error(`Project ${data.projectId} not found`);
  log.info(`Importing project ${project.id} (${project.sourceType})`);
  return projectImport.runImport(project, { zipPath: data.zipPath, token: data.token });
}

module.exports = { runImportJob };
