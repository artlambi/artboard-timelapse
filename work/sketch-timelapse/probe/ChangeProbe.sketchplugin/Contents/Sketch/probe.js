var Buffer=require('buffer').Buffer;
var Probe = (() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __commonJS = (cb, mod) => function __require2() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // node_modules/@skpm/fs/utils.js
  var require_utils = __commonJS({
    "node_modules/@skpm/fs/utils.js"(exports, module) {
      module.exports.parseStat = function parseStat(result) {
        return {
          dev: String(result.NSFileDeviceIdentifier),
          // ino: 48064969, The file system specific "Inode" number for the file.
          mode: result.NSFileType | result.NSFilePosixPermissions,
          nlink: Number(result.NSFileReferenceCount),
          uid: String(result.NSFileOwnerAccountID),
          gid: String(result.NSFileGroupOwnerAccountID),
          // rdev: 0, A numeric device identifier if the file is considered "special".
          size: Number(result.NSFileSize),
          // blksize: 4096, The file system block size for i/o operations.
          // blocks: 8, The number of blocks allocated for this file.
          atimeMs: Number(result.NSFileModificationDate.timeIntervalSince1970()) * 1e3,
          mtimeMs: Number(result.NSFileModificationDate.timeIntervalSince1970()) * 1e3,
          ctimeMs: Number(result.NSFileModificationDate.timeIntervalSince1970()) * 1e3,
          birthtimeMs: Number(result.NSFileCreationDate.timeIntervalSince1970()) * 1e3,
          atime: new Date(
            Number(result.NSFileModificationDate.timeIntervalSince1970()) * 1e3 + 0.5
          ),
          // the 0.5 comes from the node source. Not sure why it's added but in doubt...
          mtime: new Date(
            Number(result.NSFileModificationDate.timeIntervalSince1970()) * 1e3 + 0.5
          ),
          ctime: new Date(
            Number(result.NSFileModificationDate.timeIntervalSince1970()) * 1e3 + 0.5
          ),
          birthtime: new Date(
            Number(result.NSFileCreationDate.timeIntervalSince1970()) * 1e3 + 0.5
          ),
          isBlockDevice: function() {
            return result.NSFileType === NSFileTypeBlockSpecial;
          },
          isCharacterDevice: function() {
            return result.NSFileType === NSFileTypeCharacterSpecial;
          },
          isDirectory: function() {
            return result.NSFileType === NSFileTypeDirectory;
          },
          isFIFO: function() {
            return false;
          },
          isFile: function() {
            return result.NSFileType === NSFileTypeRegular;
          },
          isSocket: function() {
            return result.NSFileType === NSFileTypeSocket;
          },
          isSymbolicLink: function() {
            return result.NSFileType === NSFileTypeSymbolicLink;
          }
        };
      };
      var ERRORS = {
        EPERM: {
          message: "operation not permitted",
          errno: -1
        },
        ENOENT: {
          message: "no such file or directory",
          errno: -2
        },
        EACCES: {
          message: "permission denied",
          errno: -13
        },
        ENOTDIR: {
          message: "not a directory",
          errno: -20
        },
        EISDIR: {
          message: "illegal operation on a directory",
          errno: -21
        }
      };
      function fsError(code, options) {
        var error = new Error(
          code + ": " + ERRORS[code].message + ", " + (options.syscall || "") + (options.path ? " '" + options.path + "'" : "")
        );
        Object.keys(options).forEach(function(k) {
          error[k] = options[k];
        });
        error.code = code;
        error.errno = ERRORS[code].errno;
        return error;
      }
      module.exports.fsError = fsError;
      module.exports.fsErrorForPath = function fsErrorForPath(path, shouldBeDir, err, syscall) {
        var fileManager = NSFileManager.defaultManager();
        var doesExist = fileManager.fileExistsAtPath(path);
        if (!doesExist) {
          return fsError("ENOENT", {
            path,
            syscall: syscall || "open"
          });
        }
        var isReadable = fileManager.isReadableFileAtPath(path);
        if (!isReadable) {
          return fsError("EACCES", {
            path,
            syscall: syscall || "open"
          });
        }
        if (typeof shouldBeDir !== "undefined") {
          var isDirectory = require_fs().lstatSync(path).isDirectory();
          if (isDirectory && !shouldBeDir) {
            return fsError("EISDIR", {
              path,
              syscall: syscall || "read"
            });
          } else if (!isDirectory && shouldBeDir) {
            return fsError("ENOTDIR", {
              path,
              syscall: syscall || "read"
            });
          }
        }
        return new Error(err || "Unknown error while manipulating " + path);
      };
      module.exports.encodingFromOptions = function encodingFromOptions(options, defaultValue) {
        return options && options.encoding ? String(options.encoding) : options ? String(options) : defaultValue;
      };
      module.exports.NOT_IMPLEMENTED = function NOT_IMPLEMENTED(name) {
        return function() {
          throw new Error(
            "fs." + name + " is not implemented yet. If you feel like implementing it, any contribution will be gladly accepted on https://github.com/skpm/fs"
          );
        };
      };
    }
  });

  // node_modules/@skpm/fs/index.js
  var require_fs = __commonJS({
    "node_modules/@skpm/fs/index.js"(exports, module) {
      var Buffer2 = __require("buffer").Buffer;
      var utils = require_utils();
      var parseStat = utils.parseStat;
      var fsError = utils.fsError;
      var fsErrorForPath = utils.fsErrorForPath;
      var encodingFromOptions = utils.encodingFromOptions;
      var NOT_IMPLEMENTED = utils.NOT_IMPLEMENTED;
      module.exports.constants = {
        F_OK: 0,
        R_OK: 4,
        W_OK: 2,
        X_OK: 1
      };
      module.exports.access = NOT_IMPLEMENTED("access");
      module.exports.accessSync = function(path, mode) {
        mode = mode | 0;
        var fileManager = NSFileManager.defaultManager();
        switch (mode) {
          case 0:
            canAccess = module.exports.existsSync(path);
            break;
          case 1:
            canAccess = Boolean(Number(fileManager.isExecutableFileAtPath(path)));
            break;
          case 2:
            canAccess = Boolean(Number(fileManager.isWritableFileAtPath(path)));
            break;
          case 3:
            canAccess = Boolean(Number(fileManager.isExecutableFileAtPath(path))) && Boolean(Number(fileManager.isWritableFileAtPath(path)));
            break;
          case 4:
            canAccess = Boolean(Number(fileManager.isReadableFileAtPath(path)));
            break;
          case 5:
            canAccess = Boolean(Number(fileManager.isReadableFileAtPath(path))) && Boolean(Number(fileManager.isExecutableFileAtPath(path)));
            break;
          case 6:
            canAccess = Boolean(Number(fileManager.isReadableFileAtPath(path))) && Boolean(Number(fileManager.isWritableFileAtPath(path)));
            break;
          case 7:
            canAccess = Boolean(Number(fileManager.isReadableFileAtPath(path))) && Boolean(Number(fileManager.isWritableFileAtPath(path))) && Boolean(Number(fileManager.isExecutableFileAtPath(path)));
            break;
        }
        if (!canAccess) {
          throw new Error("Can't access " + String(path));
        }
      };
      module.exports.appendFile = NOT_IMPLEMENTED("appendFile");
      module.exports.appendFileSync = function(file, data, options) {
        if (!module.exports.existsSync(file)) {
          return module.exports.writeFileSync(file, data, options);
        }
        var handle = NSFileHandle.fileHandleForWritingAtPath(file);
        handle.seekToEndOfFile();
        var encoding = encodingFromOptions(options, "utf8");
        var nsdata = Buffer2.from(
          data,
          encoding === "NSData" || encoding === "buffer" ? void 0 : encoding
        ).toNSData();
        handle.writeData(nsdata);
      };
      module.exports.chmod = NOT_IMPLEMENTED("chmod");
      module.exports.chmodSync = function(path, mode) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        fileManager.setAttributes_ofItemAtPath_error(
          {
            NSFilePosixPermissions: mode
          },
          path,
          err
        );
        if (err.value() !== null) {
          throw fsErrorForPath(path, void 0, err.value());
        }
      };
      module.exports.chown = NOT_IMPLEMENTED("chown");
      module.exports.chownSync = NOT_IMPLEMENTED("chownSync");
      module.exports.close = NOT_IMPLEMENTED("close");
      module.exports.closeSync = NOT_IMPLEMENTED("closeSync");
      module.exports.copyFile = NOT_IMPLEMENTED("copyFile");
      module.exports.copyFileSync = function(path, dest, flags) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        fileManager.copyItemAtPath_toPath_error(path, dest, err);
        if (err.value() !== null) {
          throw fsErrorForPath(path, false, err.value());
        }
      };
      module.exports.createReadStream = NOT_IMPLEMENTED("createReadStream");
      module.exports.createWriteStream = NOT_IMPLEMENTED("createWriteStream");
      module.exports.exists = NOT_IMPLEMENTED("exists");
      module.exports.existsSync = function(path) {
        var fileManager = NSFileManager.defaultManager();
        return Boolean(Number(fileManager.fileExistsAtPath(path)));
      };
      module.exports.fchmod = NOT_IMPLEMENTED("fchmod");
      module.exports.fchmodSync = NOT_IMPLEMENTED("fchmodSync");
      module.exports.fchown = NOT_IMPLEMENTED("fchown");
      module.exports.fchownSync = NOT_IMPLEMENTED("fchownSync");
      module.exports.fdatasync = NOT_IMPLEMENTED("fdatasync");
      module.exports.fdatasyncSync = NOT_IMPLEMENTED("fdatasyncSync");
      module.exports.fstat = NOT_IMPLEMENTED("fstat");
      module.exports.fstatSync = NOT_IMPLEMENTED("fstatSync");
      module.exports.fsync = NOT_IMPLEMENTED("fsync");
      module.exports.fsyncSync = NOT_IMPLEMENTED("fsyncSync");
      module.exports.ftruncate = NOT_IMPLEMENTED("ftruncate");
      module.exports.ftruncateSync = NOT_IMPLEMENTED("ftruncateSync");
      module.exports.futimes = NOT_IMPLEMENTED("futimes");
      module.exports.futimesSync = NOT_IMPLEMENTED("futimesSync");
      module.exports.lchmod = NOT_IMPLEMENTED("lchmod");
      module.exports.lchmodSync = NOT_IMPLEMENTED("lchmodSync");
      module.exports.lchown = NOT_IMPLEMENTED("lchown");
      module.exports.lchownSync = NOT_IMPLEMENTED("lchownSync");
      module.exports.link = NOT_IMPLEMENTED("link");
      module.exports.linkSync = function(existingPath, newPath) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        fileManager.linkItemAtPath_toPath_error(existingPath, newPath, err);
        if (err.value() !== null) {
          throw fsErrorForPath(existingPath, void 0, err.value());
        }
      };
      module.exports.lstat = NOT_IMPLEMENTED("lstat");
      module.exports.lstatSync = function(path) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        var result = fileManager.attributesOfItemAtPath_error(path, err);
        if (err.value() !== null) {
          throw fsErrorForPath(path, void 0, err.value());
        }
        return parseStat(result);
      };
      module.exports.mkdir = NOT_IMPLEMENTED("mkdir");
      module.exports.mkdirSync = function(path, options) {
        var mode = 511;
        var recursive = false;
        if (options && options.mode) {
          mode = options.mode;
        }
        if (options && options.recursive) {
          recursive = options.recursive;
        }
        if (typeof options === "number") {
          mode = options;
        }
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        fileManager.createDirectoryAtPath_withIntermediateDirectories_attributes_error(
          path,
          recursive,
          {
            NSFilePosixPermissions: mode
          },
          err
        );
        if (err.value() !== null) {
          throw new Error(err.value());
        }
      };
      module.exports.mkdtemp = NOT_IMPLEMENTED("mkdtemp");
      module.exports.mkdtempSync = function(path) {
        function makeid() {
          var text = "";
          var possible = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
          for (var i = 0; i < 6; i++)
            text += possible.charAt(Math.floor(Math.random() * possible.length));
          return text;
        }
        var tempPath = path + makeid();
        module.exports.mkdirSync(tempPath);
        return tempPath;
      };
      module.exports.open = NOT_IMPLEMENTED("open");
      module.exports.openSync = NOT_IMPLEMENTED("openSync");
      module.exports.read = NOT_IMPLEMENTED("read");
      module.exports.readdir = NOT_IMPLEMENTED("readdir");
      module.exports.readdirSync = function(path, options) {
        var encoding = encodingFromOptions(options, "utf8");
        var fileManager = NSFileManager.defaultManager();
        var paths = fileManager.subpathsAtPath(path);
        var arr = [];
        for (var i = 0; i < paths.length; i++) {
          var pathName = paths[i];
          arr.push(encoding === "buffer" ? Buffer2.from(pathName) : String(pathName));
        }
        return arr;
      };
      module.exports.readFile = NOT_IMPLEMENTED("readFile");
      module.exports.readFileSync = function(path, options) {
        var encoding = encodingFromOptions(options, "buffer");
        var fileManager = NSFileManager.defaultManager();
        var data = fileManager.contentsAtPath(path);
        if (!data) {
          throw fsErrorForPath(path, false);
        }
        var buffer = Buffer2.from(data);
        if (encoding === "buffer") {
          return buffer;
        } else if (encoding === "NSData") {
          return buffer.toNSData();
        } else {
          return buffer.toString(encoding);
        }
      };
      module.exports.readlink = NOT_IMPLEMENTED("readlink");
      module.exports.readlinkSync = function(path) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        var result = fileManager.destinationOfSymbolicLinkAtPath_error(path, err);
        if (err.value() !== null) {
          throw fsErrorForPath(path, void 0, err.value());
        }
        return String(result);
      };
      module.exports.readSync = NOT_IMPLEMENTED("readSync");
      module.exports.realpath = NOT_IMPLEMENTED("realpath");
      module.exports.realpath.native = NOT_IMPLEMENTED("realpath.native");
      module.exports.realpathSync = function(path) {
        return String(
          NSString.stringWithString(path).stringByResolvingSymlinksInPath()
        );
      };
      module.exports.realpathSync.native = NOT_IMPLEMENTED("realpathSync.native");
      module.exports.rename = NOT_IMPLEMENTED("rename");
      module.exports.renameSync = function(oldPath, newPath) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        fileManager.moveItemAtPath_toPath_error(oldPath, newPath, err);
        var error = err.value();
        if (error !== null) {
          if (String(error.domain()) === "NSCocoaErrorDomain" && Number(error.code()) === 516) {
            var err2 = MOPointer.alloc().init();
            fileManager.replaceItemAtURL_withItemAtURL_backupItemName_options_resultingItemURL_error(
              NSURL.fileURLWithPath(newPath),
              NSURL.fileURLWithPath(oldPath),
              null,
              NSFileManagerItemReplacementUsingNewMetadataOnly,
              null,
              err2
            );
            if (err2.value() !== null) {
              throw fsErrorForPath(oldPath, void 0, err2.value());
            }
          } else {
            throw fsErrorForPath(oldPath, void 0, error);
          }
        }
      };
      module.exports.rmdir = NOT_IMPLEMENTED("rmdir");
      module.exports.rmdirSync = function(path) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        var isDirectory = module.exports.lstatSync(path).isDirectory();
        if (!isDirectory) {
          throw fsError("ENOTDIR", {
            path,
            syscall: "rmdir"
          });
        }
        fileManager.removeItemAtPath_error(path, err);
        if (err.value() !== null) {
          throw fsErrorForPath(path, true, err.value(), "rmdir");
        }
      };
      module.exports.stat = NOT_IMPLEMENTED("stat");
      module.exports.statSync = function(path) {
        return module.exports.lstatSync(module.exports.realpathSync(path));
      };
      module.exports.symlink = NOT_IMPLEMENTED("symlink");
      module.exports.symlinkSync = function(target, path) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        var result = fileManager.createSymbolicLinkAtPath_withDestinationPath_error(
          path,
          target,
          err
        );
        if (err.value() !== null) {
          throw new Error(err.value());
        }
      };
      module.exports.truncate = NOT_IMPLEMENTED("truncate");
      module.exports.truncateSync = function(path, len) {
        var hFile = NSFileHandle.fileHandleForUpdatingAtPath(sFilePath);
        hFile.truncateFileAtOffset(len || 0);
        hFile.closeFile();
      };
      module.exports.unlink = NOT_IMPLEMENTED("unlink");
      module.exports.unlinkSync = function(path) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        var isDirectory = module.exports.lstatSync(path).isDirectory();
        if (isDirectory) {
          throw fsError("EPERM", {
            path,
            syscall: "unlink"
          });
        }
        var result = fileManager.removeItemAtPath_error(path, err);
        if (err.value() !== null) {
          throw fsErrorForPath(path, false, err.value());
        }
      };
      module.exports.unwatchFile = NOT_IMPLEMENTED("unwatchFile");
      module.exports.utimes = NOT_IMPLEMENTED("utimes");
      module.exports.utimesSync = function(path, aTime, mTime) {
        var err = MOPointer.alloc().init();
        var fileManager = NSFileManager.defaultManager();
        var result = fileManager.setAttributes_ofItemAtPath_error(
          {
            NSFileModificationDate: aTime
          },
          path,
          err
        );
        if (err.value() !== null) {
          throw fsErrorForPath(path, void 0, err.value());
        }
      };
      module.exports.watch = NOT_IMPLEMENTED("watch");
      module.exports.watchFile = NOT_IMPLEMENTED("watchFile");
      module.exports.write = NOT_IMPLEMENTED("write");
      module.exports.writeFile = NOT_IMPLEMENTED("writeFile");
      module.exports.writeFileSync = function(path, data, options) {
        var encoding = encodingFromOptions(options, "utf8");
        var nsdata = Buffer2.from(
          data,
          encoding === "NSData" || encoding === "buffer" ? void 0 : encoding
        ).toNSData();
        nsdata.writeToFile_atomically(path, true);
      };
      module.exports.writeSync = NOT_IMPLEMENTED("writeSync");
    }
  });

  // src/checked-io.js
  var require_checked_io = __commonJS({
    "src/checked-io.js"(exports, module) {
      function createCheckedIO(base, write, errorMessage) {
        return { ...base, writeFileSync(file, data, options) {
          const exclusive = options && options.flag === "wx";
          if (exclusive && base.existsSync(file)) throw Error("File already exists: " + file);
          const encoding = typeof options === "string" ? options : options && options.encoding;
          if (!write(file, data, encoding, exclusive)) throw Error("Unable to save " + file + ": " + (errorMessage() || "filesystem write failed"));
        } };
      }
      module.exports = { createCheckedIO };
    }
  });

  // src/sketch-io.js
  var require_sketch_io = __commonJS({
    "src/sketch-io.js"(exports, module) {
      var fs = require_fs();
      var { Buffer: Buffer2 } = __require("buffer");
      var { createCheckedIO } = require_checked_io();
      var lastError;
      module.exports = createCheckedIO(fs, (file, data, encoding, exclusive) => {
        const error = MOPointer.alloc().init();
        const bytes = Buffer2.from(data, encoding).toNSData();
        const written = bytes.writeToFile_options_error(file, exclusive ? 2 : 1, error);
        lastError = error.value() ? String(error.value().localizedDescription()) : null;
        return Boolean(written);
      }, () => lastError);
    }
  });

  // probe/change-entry.js
  var require_change_entry = __commonJS({
    "probe/change-entry.js"(exports) {
      var sketch = __require("sketch");
      var fs = require_sketch_io();
      exports.onDocumentChanged = function(context) {
        const doc = sketch.getSelectedDocument();
        if (!doc) return;
        let eventDoc;
        try {
          eventDoc = sketch.fromNative(context.document);
        } catch (_) {
        }
        const changes = Array.from(context.actionContext || []).map((c) => ({ path: String(c.fullPath()), type: Number(c.type()), move: typeof c.isMove === "function" ? Boolean(c.isMove()) : false }));
        const dest = "/Users/artlambi/Documents/Codex/2026-10-08/i-m-looking-for-a-way/work/sketch-timelapse/probe/changes.json";
        let old = [];
        try {
          old = JSON.parse(fs.readFileSync(dest, "utf8"));
        } catch (_) {
        }
        fs.writeFileSync(dest, JSON.stringify(old.concat({ at: Date.now(), keys: Object.keys(context), eventDocId: eventDoc && eventDoc.id, currentDocId: doc.id, selected: doc.selectedLayers.layers.map((l) => ({ id: l.id })), changes }).slice(-30), null, 2));
      };
    }
  });
  return require_change_entry();
})();
var onDocumentChanged=Probe.onDocumentChanged;
