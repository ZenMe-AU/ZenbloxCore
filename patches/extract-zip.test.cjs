const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createRequire } = require('node:module')
const { test } = require('node:test')
const archiver = require('archiver')

const functionsPackage = require.resolve('azure-functions-core-tools/package.json', {
  paths: [path.join(__dirname, '..', 'zeninstallerPvt', 'func')]
})
const extract = createRequire(functionsPackage)('extract-zip')

async function createZip (zipPath, addEntries) {
  const output = fs.createWriteStream(zipPath)
  const archive = archiver('zip')
  const finished = new Promise((resolve, reject) => {
    output.on('close', resolve)
    output.on('error', reject)
    archive.on('error', reject)
  })
  archive.pipe(output)
  addEntries(archive)
  await archive.finalize()
  await finished
}

test('extracts regular files and rejects symlink entries', async (context) => {
  const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'extract-zip-test-'))
  context.after(() => fs.promises.rm(tempDir, { recursive: true, force: true }))

  const regularZip = path.join(tempDir, 'regular.zip')
  await createZip(regularZip, archive => archive.append('contents', { name: 'file.txt' }))
  const regularDir = path.join(tempDir, 'regular')
  await extract(regularZip, { dir: regularDir })
  assert.equal(await fs.promises.readFile(path.join(regularDir, 'file.txt'), 'utf8'), 'contents')

  const maliciousZip = path.join(tempDir, 'malicious.zip')
  await createZip(maliciousZip, archive => archive.symlink('link', '../../../../outside'))
  const maliciousDir = path.join(tempDir, 'malicious')
  await assert.rejects(extract(maliciousZip, { dir: maliciousDir }), /Symlink entry "link" is not allowed/)
  await assert.rejects(fs.promises.lstat(path.join(maliciousDir, 'link')), { code: 'ENOENT' })
})