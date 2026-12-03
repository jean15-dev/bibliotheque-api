const fs = require('node:fs/promises');
const path = require('node:path');

async function readJsonFile(dataDir, fileName) {
    const filePath = path.join(dataDir, fileName);
    const fileText = await fs.readFile(filePath, 'utf8');
    return JSON.parse(fileText);
}

async function writeJsonFile(dataDir, fileName, listToSave) {
    const filePath = path.join(dataDir, fileName);
    const jsonText = `${JSON.stringify(listToSave, null, 2)}\n`;
    await fs.writeFile(filePath, jsonText, 'utf8');
}

function nextId(list) {
    let maxId = 0;
    for (const item of list) {
        if (item.id > maxId) {
            maxId = item.id;
        }
    }
    return maxId + 1;
}

module.exports = {
    readJsonFile,
    writeJsonFile,
    nextId,
};