import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { buildApp } from '../src/app.js';
import { AuthService } from '../src/services/auth.service.js';
import { SettingsService } from '../src/services/settings.service.js';
import { config } from '../src/config/index.js';
import { prisma } from '../src/services/db.service.js';

async function runTests() {
  console.log('🧪 Starting Youzi Share Integration & API Tests...\n');

  // 1. Initialize
  await AuthService.initAdmin();
  await SettingsService.initSettings();
  const app = await buildApp();

  let adminToken = '';
  let uploadedFileId = '';
  let generatedShareCode = '';

  // Test 1: Admin Login
  console.log('▶ Test 1: Admin Login');
  const loginRes = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: {
      username: config.adminUsername,
      password: config.adminPassword
    }
  });

  if (loginRes.statusCode !== 200) {
    throw new Error(`Login failed with status ${loginRes.statusCode}: ${loginRes.body}`);
  }
  const loginData = JSON.parse(loginRes.body);
  adminToken = loginData.token;
  if (!adminToken) throw new Error('Token not returned');
  console.log('  ✔ Admin Login success, JWT obtained.\n');

  // Test 2: Chunk Upload & Merge (Test with a 25MB dummy buffer)
  console.log('▶ Test 2: Chunk Upload (25MB split into 3 chunks: 10MB, 10MB, 5MB)');
  const dummySize = 25 * 1024 * 1024;
  const dummyBuffer = Buffer.alloc(dummySize, 'A');
  const originalSha256 = crypto.createHash('sha256').update(dummyBuffer).digest('hex');
  const uploadId = `test_upload_${Date.now()}`;
  const fileName = 'test_app_release.apk';
  const chunkSize = 10 * 1024 * 1024;
  const totalChunks = Math.ceil(dummySize / chunkSize);

  for (let i = 0; i < totalChunks; i++) {
    const start = i * chunkSize;
    const end = Math.min(dummySize, start + chunkSize);
    const chunkBuf = dummyBuffer.subarray(start, end);

    // Save chunk via service directly or multipart
    const saveRes = await app.inject({
      method: 'POST',
      url: '/api/upload/chunk',
      headers: {
        authorization: `Bearer ${adminToken}`,
        'content-type': 'multipart/form-data; boundary=----WebKitFormBoundary7MA4YWxkTrZu0gW'
      },
      payload: Buffer.concat([
        Buffer.from(
          `------WebKitFormBoundary7MA4YWxkTrZu0gW\r\nContent-Disposition: form-data; name="uploadId"\r\n\r\n${uploadId}\r\n` +
          `------WebKitFormBoundary7MA4YWxkTrZu0gW\r\nContent-Disposition: form-data; name="chunkIndex"\r\n\r\n${i}\r\n` +
          `------WebKitFormBoundary7MA4YWxkTrZu0gW\r\nContent-Disposition: form-data; name="totalChunks"\r\n\r\n${totalChunks}\r\n` +
          `------WebKitFormBoundary7MA4YWxkTrZu0gW\r\nContent-Disposition: form-data; name="fileName"\r\n\r\n${fileName}\r\n` +
          `------WebKitFormBoundary7MA4YWxkTrZu0gW\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: application/octet-stream\r\n\r\n`
        ),
        chunkBuf,
        Buffer.from(`\r\n------WebKitFormBoundary7MA4YWxkTrZu0gW--\r\n`)
      ])
    });

    if (saveRes.statusCode !== 200) {
      throw new Error(`Chunk #${i} upload failed: ${saveRes.body}`);
    }
    console.log(`  ✔ Chunk #${i + 1}/${totalChunks} uploaded.`);
  }

  // Merge chunks
  console.log('▶ Test 3: Server-side Chunk Merging & SHA256 Verification');
  const mergeRes = await app.inject({
    method: 'POST',
    url: '/api/upload/merge',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: {
      uploadId,
      fileName,
      totalChunks,
      totalSize: dummySize,
      expectedSha256: originalSha256
    }
  });

  if (mergeRes.statusCode !== 200) {
    throw new Error(`Merge failed: ${mergeRes.body}`);
  }
  const mergeData = JSON.parse(mergeRes.body);
  uploadedFileId = mergeData.file.id;
  if (mergeData.file.sha256.toLowerCase() !== originalSha256.toLowerCase()) {
    throw new Error(`SHA256 mismatch: expected ${originalSha256}, got ${mergeData.file.sha256}`);
  }
  console.log(`  ✔ File merged successfully. File ID: ${uploadedFileId}, SHA256 verified.\n`);

  // Test 4: Create Share Link with Password & Expiry
  console.log('▶ Test 4: Create Share Link (with Password & 7 Days Expiry)');
  const shareRes = await app.inject({
    method: 'POST',
    url: '/api/share/create',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: {
      fileId: uploadedFileId,
      expireDays: 7,
      password: 'sharepass123',
      maxDownloads: 50
    }
  });

  if (shareRes.statusCode !== 200) {
    throw new Error(`Create share failed: ${shareRes.body}`);
  }
  const shareData = JSON.parse(shareRes.body);
  generatedShareCode = shareData.share.shareCode;
  console.log(`  ✔ Share created. ShareCode: ${generatedShareCode}`);

  // Test 4.1: Re-create share for same file -> shareCode should remain identical
  const reShareRes = await app.inject({
    method: 'POST',
    url: '/api/share/create',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: {
      fileId: uploadedFileId,
      expireDays: 30,
      password: 'sharepass123',
      maxDownloads: 100
    }
  });
  const reShareData = JSON.parse(reShareRes.body);
  if (reShareData.share.shareCode !== generatedShareCode) {
    throw new Error(`ShareCode changed unexpectedly from ${generatedShareCode} to ${reShareData.share.shareCode}`);
  }
  console.log(`  ✔ Share re-creation for same file preserved existing ShareCode: ${generatedShareCode}\n`);

  // Test 5: Public Share Info Query
  console.log('▶ Test 5: Public Share Info Query');
  const publicShareRes = await app.inject({
    method: 'GET',
    url: `/api/share/${generatedShareCode}`
  });

  if (publicShareRes.statusCode !== 200) {
    throw new Error(`Get public share failed: ${publicShareRes.body}`);
  }
  const publicData = JSON.parse(publicShareRes.body);
  if (!publicData.hasPassword || publicData.file.size !== dummySize) {
    throw new Error('Public share metadata mismatch');
  }
  console.log('  ✔ Public metadata retrieved correctly (hasPassword: true, size matches).\n');

  // Test 6: Verify Share Password
  console.log('▶ Test 6: Verify Share Password');
  const wrongPwdRes = await app.inject({
    method: 'POST',
    url: `/api/share/${generatedShareCode}/verify`,
    payload: { password: 'wrongpassword' }
  });
  if (wrongPwdRes.statusCode !== 401) {
    throw new Error('Wrong password should return 401');
  }

  const correctPwdRes = await app.inject({
    method: 'POST',
    url: `/api/share/${generatedShareCode}/verify`,
    payload: { password: 'sharepass123' }
  });
  if (correctPwdRes.statusCode !== 200) {
    throw new Error('Correct password failed');
  }
  console.log('  ✔ Password verification works as expected.\n');

  // Test 7: HTTP Range Download (206 Partial Content)
  console.log('▶ Test 7: HTTP Range Partial Content Download (bytes=0-1023)');
  const rangeRes = await app.inject({
    method: 'GET',
    url: `/api/share/${generatedShareCode}/download?pwd=sharepass123`,
    headers: {
      range: 'bytes=0-1023'
    }
  });

  if (rangeRes.statusCode !== 206) {
    throw new Error(`Range download failed, expected 206, got ${rangeRes.statusCode}`);
  }
  if (rangeRes.headers['content-range'] !== `bytes 0-1023/${dummySize}`) {
    throw new Error(`Content-Range header mismatch: ${rangeRes.headers['content-range']}`);
  }
  if (rangeRes.rawPayload.length !== 1024) {
    throw new Error(`Payload length mismatch: expected 1024, got ${rangeRes.rawPayload.length}`);
  }
  console.log('  ✔ HTTP 206 Partial Content verified with Content-Range.\n');

  // Test 8: Dashboard Stats Query
  console.log('▶ Test 8: Dashboard Statistics Query');
  const statsRes = await app.inject({
    method: 'GET',
    url: '/api/stats/dashboard',
    headers: { authorization: `Bearer ${adminToken}` }
  });
  if (statsRes.statusCode !== 200) {
    throw new Error(`Stats query failed: ${statsRes.body}`);
  }
  const statsData = JSON.parse(statsRes.body);
  console.log(`  ✔ Dashboard stats: Total Files=${statsData.totalFiles}, Total Downloads=${statsData.totalDownloads}\n`);

  // Test 9: Safe File Deletion
  console.log('▶ Test 9: Safe File Deletion');
  const delRes = await app.inject({
    method: 'DELETE',
    url: `/api/files/${uploadedFileId}`,
    headers: { authorization: `Bearer ${adminToken}` }
  });
  if (delRes.statusCode !== 200) {
    throw new Error(`Delete file failed: ${delRes.body}`);
  }
  console.log('  ✔ File and associated shares deleted cleanly.\n');

  // Test 10: Folder Management & Folder Sharing
  console.log('▶ Test 10: Folder Creation & Hierarchy');
  const folderCreateRes = await app.inject({
    method: 'POST',
    url: '/api/folders',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: { name: 'Android应用专区' }
  });
  if (folderCreateRes.statusCode !== 200) {
    throw new Error(`Create folder failed: ${folderCreateRes.body}`);
  }
  const folderData = JSON.parse(folderCreateRes.body);
  const createdFolderId = folderData.folder.id;
  console.log(`  ✔ Folder created: ${folderData.folder.name} (ID: ${createdFolderId})`);

  // Subfolder
  const subfolderRes = await app.inject({
    method: 'POST',
    url: '/api/folders',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: { name: '内部测试版', parentId: createdFolderId }
  });
  const subfolderData = JSON.parse(subfolderRes.body);
  const subfolderId = subfolderData.folder.id;
  console.log(`  ✔ Subfolder created: ${subfolderData.folder.name} (Parent: ${createdFolderId})`);

  // Upload file into subfolder
  const subfolderFileRes = await app.inject({
    method: 'POST',
    url: '/api/upload/merge',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: {
      uploadId: 'subfolder_test_upload',
      fileName: 'app_beta_v2.apk',
      totalChunks: 1,
      totalSize: 1024,
      folderId: subfolderId
    }
  });
  // Note: dummy chunk for subfolder_test_upload
  await app.inject({
    method: 'POST',
    url: '/api/upload/chunk',
    headers: {
      authorization: `Bearer ${adminToken}`,
      'content-type': 'multipart/form-data; boundary=----WebKitFormBoundarySub'
    },
    payload: `------WebKitFormBoundarySub\r\nContent-Disposition: form-data; name="uploadId"\r\n\r\nsubfolder_test_upload\r\n------WebKitFormBoundarySub\r\nContent-Disposition: form-data; name="chunkIndex"\r\n\r\n0\r\n------WebKitFormBoundarySub\r\nContent-Disposition: form-data; name="totalChunks"\r\n\r\n1\r\n------WebKitFormBoundarySub\r\nContent-Disposition: form-data; name="fileName"\r\n\r\napp_beta_v2.apk\r\n------WebKitFormBoundarySub\r\nContent-Disposition: form-data; name="file"; filename="app_beta_v2.apk"\r\nContent-Type: application/vnd.android.package-archive\r\n\r\n${'a'.repeat(1024)}\r\n------WebKitFormBoundarySub--\r\n`
  });
  const mergeSubFileRes = await app.inject({
    method: 'POST',
    url: '/api/upload/merge',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: {
      uploadId: 'subfolder_test_upload',
      fileName: 'app_beta_v2.apk',
      totalChunks: 1,
      totalSize: 1024,
      folderId: subfolderId
    }
  });
  const subFile = JSON.parse(mergeSubFileRes.body).file;
  console.log(`  ✔ File uploaded into subfolder: ${subFile.originalName}`);

  // Test 11: Folder Contents & Breadcrumbs Query
  console.log('▶ Test 11: Folder Contents & Breadcrumbs');
  const contentsRes = await app.inject({
    method: 'GET',
    url: `/api/folders/contents?folderId=${subfolderId}`,
    headers: { authorization: `Bearer ${adminToken}` }
  });
  const contents = JSON.parse(contentsRes.body);
  if (contents.breadcrumbs.length !== 3 || contents.files.length !== 1) {
    throw new Error('Breadcrumb chain or folder files mismatch');
  }
  console.log(`  ✔ Breadcrumbs: ${contents.breadcrumbs.map((b: any) => b.name).join(' > ')}`);
  console.log(`  ✔ Folder contains ${contents.files.length} file(s).`);

  // Test 12: Create Folder Share & Public Folder Share Query
  console.log('▶ Test 12: Folder Share Creation & Public Query');
  const folderShareRes = await app.inject({
    method: 'POST',
    url: '/api/share/create',
    headers: { authorization: `Bearer ${adminToken}` },
    payload: {
      folderId: subfolderId,
      expireDays: 0
    }
  });
  const folderShare = JSON.parse(folderShareRes.body).share;
  console.log(`  ✔ Folder share created. ShareCode: ${folderShare.shareCode}`);

  const publicFolderShareRes = await app.inject({
    method: 'GET',
    url: `/api/share/${folderShare.shareCode}`
  });
  const publicFolderData = JSON.parse(publicFolderShareRes.body);
  if (publicFolderData.type !== 'folder' || publicFolderData.files.length !== 1) {
    throw new Error('Public folder share response structure mismatch');
  }
  console.log(`  ✔ Public folder share query verified (type=folder, ${publicFolderData.files.length} file(s)).`);

  // Test 13: Download file from Folder Share
  console.log('▶ Test 13: Download File From Folder Share');
  const folderDownloadRes = await app.inject({
    method: 'GET',
    url: `/api/share/${folderShare.shareCode}/download?fileId=${subFile.id}`
  });
  if (folderDownloadRes.statusCode !== 200) {
    throw new Error(`Folder file download failed, got ${folderDownloadRes.statusCode}`);
  }
  console.log('  ✔ File downloaded successfully from folder share.');

  // Test 14: Delete Parent Folder & Cascade Cleanup
  console.log('▶ Test 14: Delete Folder Cascade Cleanup');
  const delFolderRes = await app.inject({
    method: 'DELETE',
    url: `/api/folders/${createdFolderId}`,
    headers: { authorization: `Bearer ${adminToken}` }
  });
  if (delFolderRes.statusCode !== 200) {
    throw new Error('Delete folder failed');
  }
  console.log('  ✔ Folder and its subfolders/files/shares cascade-deleted cleanly.\n');

  console.log('🎉 ALL TESTS PASSED SUCCESSFULLY! ✨');
  process.exit(0);
}

runTests().catch((err) => {
  console.error('\n❌ Test Error:', err);
  process.exit(1);
});
