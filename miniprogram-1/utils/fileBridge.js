// 纯 plus.android（Native.js）实现公共「下载」目录的文件保存与读取，兼容 Android 9+。
// Android 9 使用 File API；Android 10+ 优先 MediaStore.Downloads，失败回退 File API。

const BACKUP_PREFIX = 'jizhang-backup-';
const BACKUP_DIR = '记账备份';

function sdkInt() {
  try {
    if (typeof plus === 'undefined' || !plus.android) return 0;
    return plus.android.importClass('android.os.Build').VERSION.SDK_INT;
  } catch (e) {
    return 0;
  }
}

function importClass(name) {
  return plus.android.importClass(name);
}

function ip(obj) {
  plus.android.importClass(obj);
  return obj;
}

function downloadRoot() {
  // Native.js 中 Java 静态常量（如 Environment.DIRECTORY_DOWNLOADS）可能取不到，
  // 因此直接传字符串，并对返回 null 做多级回退。
  try {
    const Environment = importClass('android.os.Environment');
    if (Environment) {
      const dir = Environment.getExternalStoragePublicDirectory('Download');
      if (dir) {
        const path = dir.getAbsolutePath();
        if (path) return String(path);
      }
    }
  } catch (e) {
    console.warn('获取公共下载目录失败，使用备用路径', e);
  }
  try {
    const File = importClass('java.io.File');
    const candidates = ['/storage/emulated/0/Download', '/sdcard/Download'];
    for (let i = 0; i < candidates.length; i++) {
      const f = new File(candidates[i]);
      if (f && f.exists()) return candidates[i];
    }
  } catch (e) {
    console.warn('检查备用下载目录失败', e);
  }
  return '/sdcard/Download';
}

function backupDirPath() {
  return downloadRoot() + '/' + BACKUP_DIR;
}

function writeViaFile(path, text) {
  const File = importClass('java.io.File');
  const FileOutputStream = importClass('java.io.FileOutputStream');
  const OutputStreamWriter = importClass('java.io.OutputStreamWriter');
  const parent = new File(path.slice(0, path.lastIndexOf('/')));
  if (!parent.exists()) parent.mkdirs();
  const writer = new OutputStreamWriter(new FileOutputStream(path, false), 'utf-8');
  try {
    writer.write(text);
    writer.flush();
  } finally {
    writer.close();
  }
  return path;
}

function readViaFile(path) {
  const File = importClass('java.io.File');
  const FileInputStream = importClass('java.io.FileInputStream');
  const InputStreamReader = importClass('java.io.InputStreamReader');
  const BufferedReader = importClass('java.io.BufferedReader');
  const file = new File(path);
  if (!file.exists()) throw new Error('文件不存在: ' + path);
  const reader = new BufferedReader(new InputStreamReader(new FileInputStream(file), 'utf-8'));
  try {
    const lines = [];
    let line;
    while ((line = reader.readLine()) !== null) lines.push(line);
    return lines.join('\n');
  } finally {
    reader.close();
  }
}

function writeViaMediaStore(fileName, text) {
  const Downloads = importClass('android.provider.MediaStore$Downloads');
  if (!Downloads) throw new Error('MediaStore.Downloads 不可用');
  const ContentValues = importClass('android.content.ContentValues');
  const OutputStreamWriter = importClass('java.io.OutputStreamWriter');
  const context = plus.android.runtimeMainActivity().getApplicationContext();
  const resolver = context.getContentResolver();
  const values = new ContentValues();
  values.put(Downloads.DISPLAY_NAME, fileName);
  values.put(Downloads.MIME_TYPE, 'application/json');
  values.put(Downloads.RELATIVE_PATH, 'Download/' + BACKUP_DIR);
  values.put(Downloads.IS_PENDING, 1);
  const uri = resolver.insert(Downloads.EXTERNAL_CONTENT_URI, values);
  if (!uri) throw new Error('MediaStore 插入失败');
  const writer = new OutputStreamWriter(resolver.openOutputStream(uri), 'utf-8');
  try {
    writer.write(text);
    writer.flush();
  } finally {
    writer.close();
  }
  values.clear();
  values.put(Downloads.IS_PENDING, 0);
  resolver.update(uri, values, null, null);
  return 'Download/' + BACKUP_DIR + '/' + fileName;
}

function listViaMediaStore() {
  const Downloads = importClass('android.provider.MediaStore$Downloads');
  if (!Downloads) throw new Error('MediaStore.Downloads 不可用');
  const context = plus.android.runtimeMainActivity().getApplicationContext();
  const resolver = ip(context.getContentResolver());
  const projection = [Downloads._ID, Downloads.DISPLAY_NAME, Downloads.SIZE];
  const cursorRaw = resolver.query(Downloads.EXTERNAL_CONTENT_URI, projection, null, null, null);
  const cursor = cursorRaw ? ip(cursorRaw) : null;
  if (!cursor) throw new Error('MediaStore 查询返回空');
  const result = [];
  try {
    while (cursor.moveToNext()) {
      const name = String(cursor.getString(1) || '');
      if (name.indexOf(BACKUP_PREFIX) === 0 && name.slice(-5).toLowerCase() === '.json') {
        result.push({
          id: cursor.getLong(0),
          name: name,
          size: cursor.getLong(2),
          displayPath: 'Download/' + name,
          mediaStore: true
        });
      }
    }
  } finally {
    cursor.close();
  }
  return result;
}

function readViaMediaStore(entry) {
  const Downloads = importClass('android.provider.MediaStore$Downloads');
  if (!Downloads) throw new Error('MediaStore.Downloads 不可用');
  const ContentUris = importClass('android.content.ContentUris');
  const InputStreamReader = importClass('java.io.InputStreamReader');
  const BufferedReader = importClass('java.io.BufferedReader');
  const context = plus.android.runtimeMainActivity().getApplicationContext();
  const resolver = ip(context.getContentResolver());
  const uri = ip(ContentUris.withAppendedId(Downloads.EXTERNAL_CONTENT_URI, entry.id));
  const streamRaw = resolver.openInputStream(uri);
  const stream = streamRaw ? ip(streamRaw) : null;
  if (!stream) throw new Error('无法打开备份文件流');
  const reader = new BufferedReader(new InputStreamReader(stream, 'utf-8'));
  try {
    const lines = [];
    let line;
    while ((line = reader.readLine()) !== null) lines.push(line);
    return lines.join('\n');
  } finally {
    reader.close();
  }
}

function listViaFile() {
  const File = importClass('java.io.File');
  const result = [];
  const seen = {};
  const push = (f) => {
    if (!f) return;
    try {
      const name = String(f.getName() || '');
      if (!name || seen[name]) return;
      if (name.indexOf(BACKUP_PREFIX) !== 0 || name.slice(-5).toLowerCase() !== '.json') return;
      const path = String(f.getAbsolutePath() || '');
      if (!path) return;
      seen[name] = true;
      result.push({
        name: name,
        path: path,
        size: Number(f.length()) || 0,
        displayPath: path,
        mediaStore: false
      });
    } catch (e) {
      console.warn('读取文件项失败', e);
    }
  };
  const roots = [backupDirPath(), downloadRoot()];
  console.log('扫描备份目录:', roots.join(' | '));
  roots.forEach((root) => {
    try {
      const dir = new File(root);
      if (!dir.exists() || !dir.isDirectory()) return;
      const files = dir.listFiles();
      if (!files) return;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (!f) continue;
        if (f.isDirectory()) {
          // 兼容微信等应用把备份保存到 Download 的子目录
          const children = f.listFiles();
          if (!children) continue;
          for (let j = 0; j < children.length; j++) push(children[j]);
        } else {
          push(f);
        }
      }
    } catch (e) {
      console.warn('扫描目录失败:', root, e);
    }
  });
  return result;
}

export function requestPermissions() {
  return new Promise((resolve) => {
    try {
      if (sdkInt() >= 33) {
        resolve(true);
        return;
      }
      plus.android.requestPermissions(
        [
          'android.permission.READ_EXTERNAL_STORAGE',
          'android.permission.WRITE_EXTERNAL_STORAGE'
        ],
        () => resolve(true),
        () => resolve(false)
      );
    } catch (e) {
      console.warn('权限申请接口不可用，直接尝试文件操作', e);
      resolve(true);
    }
  });
}

export function saveTextToDownloads(fileName, text) {
  return requestPermissions().then(() => {
    if (sdkInt() >= 29) {
      try {
        return writeViaMediaStore(fileName, text);
      } catch (e) {
        console.warn('MediaStore 写入失败，回退 File API', e);
      }
    }
    return writeViaFile(backupDirPath() + '/' + fileName, text);
  });
}

export function listBackupFiles() {
  return requestPermissions().then(() => {
    let result = [];
    if (sdkInt() >= 29) {
      try {
        result = listViaMediaStore();
      } catch (e) {
        console.warn('MediaStore 查询失败，回退 File API', e);
      }
    }
    if (!result.length) {
      try {
        result = listViaFile();
      } catch (e) {
        console.error('扫描备份文件失败', e && e.message || e);
      }
    }
    return result.sort((a, b) => String(b.name).localeCompare(String(a.name)));
  });
}

export function readBackupFile(entry) {
  return requestPermissions().then(() => {
    if (entry.mediaStore) {
      try {
        return readViaMediaStore(entry);
      } catch (e) {
        console.warn('MediaStore 读取失败，尝试路径读取', e);
        if (entry.path) return readViaFile(entry.path);
        throw e;
      }
    }
    return readViaFile(entry.path);
  });
}

const PICK_REQUEST = 10086;
let pendingPick = null;

function readFromUri(uri) {
  const InputStreamReader = importClass('java.io.InputStreamReader');
  const BufferedReader = importClass('java.io.BufferedReader');
  const context = plus.android.runtimeMainActivity();
  const resolver = ip(context.getContentResolver());
  const streamRaw = resolver.openInputStream(uri);
  const stream = streamRaw ? ip(streamRaw) : null;
  if (!stream) throw new Error('无法打开所选文件');
  const reader = new BufferedReader(new InputStreamReader(stream, 'utf-8'));
  try {
    const lines = [];
    let line;
    while ((line = reader.readLine()) !== null) lines.push(line);
    return lines.join('\n');
  } finally {
    reader.close();
  }
}

function displayNameFromUri(uri) {
  try {
    const OpenableColumns = importClass('android.provider.OpenableColumns');
    const context = plus.android.runtimeMainActivity();
    const resolver = ip(context.getContentResolver());
    const cursorRaw = resolver.query(uri, null, null, null, null);
    const cursor = cursorRaw ? ip(cursorRaw) : null;
    if (cursor) {
      try {
        if (cursor.moveToFirst()) {
          const idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
          if (idx >= 0) {
            const name = cursor.getString(idx);
            if (name) return String(name);
          }
        }
      } finally {
        cursor.close();
      }
    }
  } catch (e) {
    console.warn('读取所选文件名失败', e);
  }
  try {
    const segment = uri.getLastPathSegment();
    if (segment) return decodeURIComponent(String(segment).split('/').pop());
  } catch (e) {}
  return '备份文件';
}

export function pickBackupFile() {
  return new Promise((resolve, reject) => {
    if (typeof plus === 'undefined' || !plus.android || plus.os.name !== 'Android') {
      reject(new Error('仅支持 Android 平台选择文件'));
      return;
    }
    const context = plus.android.runtimeMainActivity();
    const Intent = importClass('android.content.Intent');
    const intent = new Intent(Intent.ACTION_OPEN_DOCUMENT || 'android.intent.action.OPEN_DOCUMENT');
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    intent.setType('*/*');
    try { intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (e) {}
    try { intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION); } catch (e) {}

    const finish = (err, value) => {
      const pending = pendingPick;
      pendingPick = null;
      try { context.onActivityResult = pending ? pending.previous : undefined; } catch (e) {}
      if (err) reject(err); else resolve(value);
    };

    pendingPick = { previous: context.onActivityResult };
    context.onActivityResult = function (requestCode, resultCode, data) {
      const pending = pendingPick;
      if (pending && typeof pending.previous === 'function') {
        try { pending.previous.apply(this, arguments); } catch (e) {}
      }
      if (!pending || requestCode !== PICK_REQUEST) return;
      let ok = -1;
      try { ok = importClass('android.app.Activity').RESULT_OK; } catch (e) {}
      if (resultCode !== ok || !data) {
        finish(null, null);
        return;
      }
      try {
        const uri = data.getData();
        if (!uri) {
          finish(null, null);
          return;
        }
        importClass(uri);
        const text = readFromUri(uri);
        finish(null, { name: displayNameFromUri(uri), text: text, size: text.length });
      } catch (e) {
        finish(e);
      }
    };

    try {
      context.startActivityForResult(intent, PICK_REQUEST);
    } catch (e) {
      finish(e);
    }
  });
}

export default {
  requestPermissions,
  saveTextToDownloads,
  listBackupFiles,
  readBackupFile,
  pickBackupFile
};
