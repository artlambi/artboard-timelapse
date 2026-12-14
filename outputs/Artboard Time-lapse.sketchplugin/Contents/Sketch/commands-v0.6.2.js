var Buffer = require('buffer').Buffer;
var TimeLapse = (() => {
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
        const written = typeof data === "string" && !exclusive && (!encoding || /^utf-?8$/i.test(encoding)) ? NSString.stringWithString(data).writeToFile_atomically_encoding_error(file, false, 4, error) : Buffer2.from(data, encoding).toNSData().writeToFile_options_error(file, exclusive ? 2 : 1, error);
        lastError = error.value() ? String(error.value().localizedDescription()) : null;
        return Boolean(written);
      }, () => lastError);
    }
  });

  // node_modules/@skpm/child_process/lib/handleData.js
  var require_handleData = __commonJS({
    "node_modules/@skpm/child_process/lib/handleData.js"(exports, module) {
      var Buffer2 = __require("buffer").Buffer;
      function handleBuffer(buffer, encoding) {
        if (encoding === "buffer") {
          return buffer;
        }
        if (encoding === "NSData") {
          return buffer.toNSData();
        }
        return buffer.toString(encoding);
      }
      module.exports = function handleData(data, encoding) {
        var buffer = Buffer2.from(data);
        return handleBuffer(buffer, encoding);
      };
    }
  });

  // node_modules/@skpm/child_process/lib/normalizeSpawnArguments.js
  var require_normalizeSpawnArguments = __commonJS({
    "node_modules/@skpm/child_process/lib/normalizeSpawnArguments.js"(exports, module) {
      module.exports = function normalizeSpawnArguments(file, args, options) {
        if (typeof file !== "string" || file.length === 0) {
          throw new Error("ERR_INVALID_ARG_TYPE");
        }
        if (Array.isArray(args)) {
          args = args.slice(0);
        } else if (args !== void 0 && (args === null || typeof args !== "object")) {
          throw new Error("ERR_INVALID_ARG_TYPE args");
        } else {
          options = args;
          args = [];
        }
        if (options === void 0) {
          options = {};
        } else if (options === null || typeof options !== "object") {
          throw new Error("ERR_INVALID_ARG_TYPE options");
        }
        if (options.cwd != null && typeof options.cwd !== "string") {
          throw new Error("ERR_INVALID_ARG_TYPE options.cwd");
        }
        if (options.detached != null && typeof options.detached !== "boolean") {
          throw new Error("ERR_INVALID_ARG_TYPE options.detached");
        }
        if (options.uid != null && !Number.isInteger(options.uid)) {
          throw new Error("ERR_INVALID_ARG_TYPE options.uid");
        }
        if (options.gid != null && !Number.isInteger(options.gid)) {
          throw new Error("ERR_INVALID_ARG_TYPE options.gid");
        }
        if (options.shell != null && typeof options.shell !== "boolean" && typeof options.shell !== "string") {
          throw new Error("ERR_INVALID_ARG_TYPE options.shell");
        }
        if (options.argv0 != null && typeof options.argv0 !== "string") {
          throw new Error("ERR_INVALID_ARG_TYPE options.argv0");
        }
        options = Object.assign({}, options);
        if (options.shell) {
          var command = [file].concat(args).join(" ");
          if (typeof options.shell === "string") {
            file = options.shell;
          } else {
            file = "/bin/bash";
          }
          args = ["-l", "-c", command];
        }
        if (typeof options.argv0 === "string") {
          args.unshift(options.argv0);
        }
        var stdio = ["pipe", "pipe", "pipe"];
        if (typeof options.stdio === "string") {
          if (options.stdio === "inherit") {
            stdio = [0, 1, 2];
          } else {
            stdio = [options.stdio, options.stdio, options.stdio];
          }
        } else if (Array.isArray(options.stdio)) {
          if (options.stdio[0] || options.stdio[0] === 0) {
            if (options.stdio[0] === "inherit") {
              stdio[0] = 0;
            } else {
              stdio[0] = options.stdio[0];
            }
          }
          if (options.stdio[1] || options.stdio[1] === 0) {
            if (options.stdio[1] === "inherit") {
              stdio[1] = 1;
            } else {
              stdio[1] = options.stdio[1];
            }
          }
          if (options.stdio[2] || options.stdio[2] === 0) {
            if (options.stdio[2] === "inherit") {
              stdio[2] = 2;
            } else {
              stdio[2] = options.stdio[2];
            }
          }
        }
        var env = options.env;
        return {
          file,
          args,
          options,
          envPairs: env,
          stdio
        };
      };
    }
  });

  // node_modules/@skpm/child_process/lib/spawnSync.js
  var require_spawnSync = __commonJS({
    "node_modules/@skpm/child_process/lib/spawnSync.js"(exports, module) {
      var handleData = require_handleData();
      var normalizeSpawnArguments = require_normalizeSpawnArguments();
      function spawnSync(_command, _args, _options) {
        var opts = normalizeSpawnArguments(_command, _args, _options);
        if (opts.file[0] !== "." && opts.file[0] !== "/" && opts.file[0] !== "~") {
          var whichChild = spawnSync(
            "/bin/bash",
            ["-l", "-c", "which " + opts.file],
            { encoding: "utf8" }
          );
          if (whichChild.err) {
            return whichChild;
          }
          var resolvedCommand = String(whichChild.stdout).trim();
          if (!resolvedCommand.length) {
            return {
              err: new Error(String(opts.file) + " ENOENT")
            };
          }
          return spawnSync(resolvedCommand, _args, _options);
        }
        var options = opts.options;
        var pipe = NSPipe.pipe();
        var errPipe = NSPipe.pipe();
        try {
          var task = NSTask.alloc().init();
          task.setLaunchPath(
            NSString.stringWithString(opts.file).stringByExpandingTildeInPath()
          );
          task.arguments = NSArray.arrayWithArray(opts.args || []);
          if (opts.envPairs) {
            task.environment = opts.envPairs;
          }
          if (options.cwd) {
            task.setCurrentDirectoryPath(
              NSString.stringWithString(options.cwd).stringByExpandingTildeInPath()
            );
          }
          task.setStandardOutput(pipe);
          task.setStandardError(errPipe);
          task.launch();
          task.waitUntilExit();
          var stdoutIgnored = false;
          var stderrIgnored = false;
          var data;
          var stdoutValue;
          var stderrValue;
          if (opts.stdio[1] === "ignored") {
            stdoutIgnored = true;
          } else if (opts.stdio[1] === 1) {
            data = pipe.fileHandleForReading().readDataToEndOfFile();
            stdoutValue = handleData(data, options.encoding || "buffer");
            console.log(stdoutValue);
          } else if (opts.stdio[1] === 2) {
            data = pipe.fileHandleForReading().readDataToEndOfFile();
            stdoutValue = handleData(data, options.encoding || "buffer");
            console.error(stdoutValue);
          }
          if (opts.stdio[2] === "ignored") {
            stderrIgnored = true;
          } else if (opts.stdio[2] === 1) {
            data = errPipe.fileHandleForReading().readDataToEndOfFile();
            stderrValue = handleData(data, options.encoding || "buffer");
            console.log(stderrValue);
          } else if (opts.stdio[2] === 2) {
            data = errPipe.fileHandleForReading().readDataToEndOfFile();
            stderrValue = handleData(data, options.encoding || "buffer");
            console.error(stderrValue);
          }
          return {
            pid: String(task.processIdentifier()),
            status: Number(task.terminationStatus()),
            get stdout() {
              if (stdoutIgnored) {
                return null;
              }
              if (stdoutValue) {
                return stdoutValue;
              }
              data = pipe.fileHandleForReading().readDataToEndOfFile();
              return handleData(data, options.encoding || "buffer");
            },
            get stderr() {
              if (stderrIgnored) {
                return null;
              }
              if (stderrValue) {
                return stderrValue;
              }
              data = errPipe.fileHandleForReading().readDataToEndOfFile();
              return handleData(data, options.encoding || "buffer");
            }
          };
        } catch (err) {
          return {
            err
          };
        }
      }
      module.exports = spawnSync;
    }
  });

  // node_modules/@skpm/child_process/lib/spawn.js
  var require_spawn = __commonJS({
    "node_modules/@skpm/child_process/lib/spawn.js"(exports, module) {
      var Buffer2 = __require("buffer").Buffer;
      var EventEmitter = __require("events");
      var Readable = __require("stream").Readable;
      var Writable = __require("stream").Writable;
      var spawnSync = require_spawnSync();
      var normalizeSpawnArguments = require_normalizeSpawnArguments();
      module.exports = function spawn(_command, _args, _options) {
        var opts = normalizeSpawnArguments(_command, _args, _options);
        var result = new EventEmitter();
        if (opts.file[0] !== "." && opts.file[0] !== "/" && opts.file[0] !== "~") {
          var whichChild = spawnSync(
            "/bin/bash",
            ["-l", "-c", "which " + opts.file],
            { encoding: "utf8" }
          );
          var resolvedCommand = String(whichChild.stdout || "").trim();
          if (whichChild.err || !resolvedCommand.length) {
            result.stderr = new EventEmitter();
            result.stdout = new EventEmitter();
            result.pid = "-1";
            result.stderr.setEncoding = function setEncoding(encoding) {
              result.stderr.encoding = encoding;
            };
            result.stdout.setEncoding = function setEncoding(encoding) {
              result.stdout.encoding = encoding;
            };
            if (!resolvedCommand.length) {
              result.emit("error", new Error(String(opts.file) + " ENOENT"));
            } else {
              result.emit("error", whichChild.err);
            }
            return result;
          }
          return spawn(resolvedCommand, _args, _options);
        }
        var options = opts.options;
        result.killed = false;
        var fiber = coscript.createFiber();
        var task;
        var signal = null;
        var readingStderr = false;
        var readingStdout = false;
        result.stderr = new Readable({
          read: function read() {
            readingStderr = true;
          }
        });
        result.stdout = new Readable({
          read: function read() {
            readingStdout = true;
          }
        });
        function onStdout(data) {
          if (data && data.length() && readingStdout) {
            if (!result.stdout.push(Buffer2.from(data))) {
              readingStdout = false;
              task.standardOutput().fileHandleForReading().setReadabilityHandler(null);
            }
          }
        }
        function onStderr(data) {
          if (data && data.length() && readingStderr) {
            if (!result.stderr.push(Buffer2.from(data))) {
              readingStderr = false;
              task.standardError().fileHandleForReading().setReadabilityHandler(null);
            }
          }
        }
        result.stdin = new Writable({
          write: function write(chunk, encoding, callback) {
            task.standardInput().fileHandleForWriting().writeData(chunk.toNSData());
            callback();
          },
          final: function finish(callback) {
            task.standardInput().fileHandleForWriting().closeFile();
            callback();
          }
        });
        result.stdio = [result.stdin, result.stdout, result.stderr];
        try {
          task = NSTask.alloc().init();
          var inPipe = NSPipe.pipe();
          var pipe = NSPipe.pipe();
          var errPipe = NSPipe.pipe();
          task.setStandardInput(inPipe);
          task.setStandardOutput(pipe);
          task.setStandardError(errPipe);
          task.standardOutput().fileHandleForReading().setReadabilityHandler(
            __mocha__.createBlock_function(
              'v16@?0@"NSFileHandle"8',
              function readStdOut(fileHandle) {
                try {
                  onStdout(fileHandle.availableData());
                } catch (err) {
                  if (typeof process !== "undefined" && process.listenerCount && process.listenerCount("uncaughtException")) {
                    process.emit("uncaughtException", err, "uncaughtException");
                  } else {
                    console.error(err);
                  }
                }
              }
            )
          );
          task.standardError().fileHandleForReading().setReadabilityHandler(
            __mocha__.createBlock_function(
              'v16@?0@"NSFileHandle"8',
              function readStdOut(fileHandle) {
                try {
                  onStderr(fileHandle.availableData());
                } catch (err) {
                  if (typeof process !== "undefined" && process.listenerCount && process.listenerCount("uncaughtException")) {
                    process.emit("uncaughtException", err, "uncaughtException");
                  } else {
                    console.error(err);
                  }
                }
              }
            )
          );
          task.setLaunchPath(
            NSString.stringWithString(opts.file).stringByExpandingTildeInPath()
          );
          task.arguments = NSArray.arrayWithArray(opts.args || []);
          if (opts.envPairs) {
            task.environment = opts.envPairs;
          }
          if (options.cwd) {
            task.setCurrentDirectoryPath(
              NSString.stringWithString(options.cwd).stringByExpandingTildeInPath()
            );
          }
          task.setTerminationHandler(
            __mocha__.createBlock_function(
              'v16@?0@"NSTask"8',
              function handleTermination(_task) {
                try {
                  _task.standardError().fileHandleForReading().setReadabilityHandler(null);
                  _task.standardOutput().fileHandleForReading().setReadabilityHandler(null);
                  result.stderr.emit("close");
                  result.stdout.emit("close");
                  result.killed = true;
                  result.emit("close", Number(_task.terminationStatus()), signal);
                } catch (err) {
                  if (typeof process !== "undefined" && process.listenerCount && process.listenerCount("uncaughtException")) {
                    process.emit("uncaughtException", err, "uncaughtException");
                  } else {
                    console.error(err);
                  }
                }
                fiber.cleanup();
              }
            )
          );
          task.launch();
        } catch (err) {
          fiber.cleanup();
          setImmediate(function() {
            result.emit("error", err);
          });
          return result;
        }
        result.kill = function kill(_signal) {
          if (!result.killed) {
            signal = _signal;
            task.terminate();
          }
        };
        result.pid = String(task.processIdentifier());
        return result;
      };
    }
  });

  // node_modules/@skpm/child_process/lib/execFile.js
  var require_execFile = __commonJS({
    "node_modules/@skpm/child_process/lib/execFile.js"(exports, module) {
      var spawn = require_spawn();
      var handleData = require_handleData();
      function validateTimeout(timeout) {
        if (timeout != null && !(Number.isInteger(timeout) && timeout >= 0)) {
          throw new Error("ERR_OUT_OF_RANGE options.timeout");
        }
      }
      function validateMaxBuffer(maxBuffer) {
        if (maxBuffer != null && !(typeof maxBuffer === "number" && maxBuffer >= 0)) {
          throw new Error("ERR_OUT_OF_RANGE options.maxBuffer");
        }
      }
      function concatData(prev, data) {
        prev.appendData(data);
        return prev;
      }
      module.exports = function execFile(file, args, options, callback) {
        var defaultOptions = {
          encoding: "utf8",
          timeout: 0,
          maxBuffer: 200 * 1024,
          killSignal: "SIGTERM",
          cwd: void 0,
          env: void 0,
          shell: false
        };
        if (typeof args === "function") {
          callback = args;
          args = [];
          options = defaultOptions;
        } else if (typeof args === "object" && !Array.isArray(args)) {
          callback = options;
          options = Object.assign(defaultOptions, args);
          args = [];
        } else {
          options = Object.assign(defaultOptions, options);
        }
        validateTimeout(options.timeout);
        validateMaxBuffer(options.maxBuffer);
        var child = spawn(file, args, {
          cwd: options.cwd,
          env: options.env,
          gid: options.gid,
          uid: options.uid,
          shell: options.shell
        });
        var encoding = options.encoding;
        var _stdout = [];
        var _stderr = [];
        var stdoutLen = 0;
        var stderrLen = 0;
        var killed = false;
        var exited = false;
        var timeoutId;
        var ex = null;
        var cmd = file;
        function exithandler(code, signal) {
          if (exited) return;
          exited = true;
          if (timeoutId) {
            clearTimeout(timeoutId);
            timeoutId = null;
          }
          if (!callback) return;
          var stdout = handleData(
            NSData.dataWithData(_stdout.reduce(concatData, NSMutableData.data())),
            encoding
          );
          var stderr = handleData(
            NSData.dataWithData(_stderr.reduce(concatData, NSMutableData.data())),
            encoding
          );
          if (!ex && code === 0 && signal === null) {
            callback(null, stdout, stderr);
            return;
          }
          if (args.length !== 0) {
            cmd += " " + args.join(" ");
          }
          if (!ex) {
            ex = new Error("Command failed: " + cmd + "\n" + stderr);
            ex.killed = child.killed || killed;
            ex.code = code;
            ex.signal = signal;
          }
          ex.cmd = cmd;
          callback(ex, stdout, stderr);
        }
        function errorhandler(e) {
          ex = e;
          exithandler();
        }
        function kill() {
          killed = true;
          try {
            child.kill(options.killSignal);
          } catch (e) {
            ex = e;
            exithandler();
          }
        }
        if (options.timeout > 0) {
          timeoutId = setTimeout(function delayedKill() {
            kill();
            timeoutId = null;
          }, options.timeout);
        }
        if (child.stdout) {
          child.stdout.setEncoding("NSData");
          child.stdout.on("data", function onChildStdout(chunk) {
            stdoutLen += chunk.length();
            if (stdoutLen > options.maxBuffer) {
              ex = new Error("ERR_CHILD_PROCESS_STDIO_MAXBUFFER stdout");
              kill();
            } else {
              _stdout.push(chunk);
            }
          });
        }
        if (child.stderr) {
          child.stderr.setEncoding("NSData");
          child.stderr.on("data", function onChildStderr(chunk) {
            stderrLen += chunk.length();
            if (stderrLen > options.maxBuffer) {
              ex = new Error("ERR_CHILD_PROCESS_STDIO_MAXBUFFER stderr");
              kill();
            } else {
              _stderr.push(chunk);
            }
          });
        }
        child.addListener("close", exithandler);
        child.addListener("error", errorhandler);
        return child;
      };
    }
  });

  // node_modules/@skpm/child_process/lib/exec.js
  var require_exec = __commonJS({
    "node_modules/@skpm/child_process/lib/exec.js"(exports, module) {
      var execFile = require_execFile();
      function normalizeExecArgs(command, options, callback) {
        if (typeof options === "function") {
          callback = options;
          options = void 0;
        }
        options = Object.assign({}, options);
        options.shell = typeof options.shell === "string" ? options.shell : true;
        return {
          file: command,
          options,
          callback
        };
      }
      module.exports = function exec(command, options, callback) {
        var opts = normalizeExecArgs(command, options, callback);
        return execFile(opts.file, opts.options, opts.callback);
      };
    }
  });

  // node_modules/@skpm/child_process/lib/execFileSync.js
  var require_execFileSync = __commonJS({
    "node_modules/@skpm/child_process/lib/execFileSync.js"(exports, module) {
      var spawnSync = require_spawnSync();
      function validateTimeout(timeout) {
        if (timeout != null && !(Number.isInteger(timeout) && timeout >= 0)) {
          throw new Error("ERR_OUT_OF_RANGE options.timeout");
        }
      }
      function validateMaxBuffer(maxBuffer) {
        if (maxBuffer != null && !(typeof maxBuffer === "number" && maxBuffer >= 0)) {
          throw new Error("ERR_OUT_OF_RANGE options.maxBuffer");
        }
      }
      module.exports = function execFileSync(file, args, options) {
        var defaultOptions = {
          encoding: "buffer",
          timeout: 0,
          maxBuffer: 200 * 1024,
          killSignal: "SIGTERM",
          cwd: null,
          env: null,
          shell: false
        };
        if (typeof args === "object" && !Array.isArray(args)) {
          options = Object.assign(defaultOptions, args);
          args = [];
        } else {
          options = Object.assign(defaultOptions, options || {});
        }
        validateTimeout(options.timeout);
        validateMaxBuffer(options.maxBuffer);
        var child = spawnSync(file, args, {
          cwd: options.cwd,
          env: options.env,
          gid: options.gid,
          uid: options.uid,
          shell: options.shell,
          encoding: options.encoding,
          stdio: ["pipe", "pipe", "inherit"]
        });
        if (child.status !== 0) {
          var error = new Error("Failed to run: " + String(child.stderr));
          error.pid = child.pid;
          error.status = child.status;
          error.stdout = child.stdout;
          error.stderr = child.stderr;
          throw error;
        }
        return child.stdout;
      };
    }
  });

  // node_modules/@skpm/child_process/lib/execSync.js
  var require_execSync = __commonJS({
    "node_modules/@skpm/child_process/lib/execSync.js"(exports, module) {
      var execFileSync = require_execFileSync();
      function normalizeExecArgs(command, options) {
        options = Object.assign({}, options);
        options.shell = typeof options.shell === "string" ? options.shell : true;
        return {
          file: command,
          options
        };
      }
      module.exports = function execSync(command, options) {
        var opts = normalizeExecArgs(command, options);
        return execFileSync(opts.file, opts.options);
      };
    }
  });

  // node_modules/@skpm/child_process/index.js
  var require_child_process = __commonJS({
    "node_modules/@skpm/child_process/index.js"(exports, module) {
      module.exports.exec = require_exec();
      module.exports.execFile = require_execFile();
      module.exports.spawn = require_spawn();
      module.exports.spawnSync = require_spawnSync();
      module.exports.execFileSync = require_execFileSync();
      module.exports.execSync = require_execSync();
    }
  });

  // src/target.js
  var require_target = __commonJS({
    "src/target.js"(exports, module) {
      function frameTarget(doc, layer) {
        return { documentId: doc.id, layerId: layer.id, name: layer.name, width: layer.frame.width, height: layer.frame.height };
      }
      function selectedTarget(doc) {
        if (!doc) throw Error("Open a Sketch document and select one artboard.");
        const targets = {};
        for (const selected of doc.selectedLayers.layers) {
          let layer = selected;
          while (layer && layer.parent && layer.parent.type !== "Page") layer = layer.parent;
          if (!layer || !layer.parent || !layer.isFrame) throw Error("Select one artboard or layers inside that artboard.");
          targets[layer.id] = layer;
        }
        const ids = Object.keys(targets);
        if (ids.length !== 1) throw Error("Select one artboard or layers inside that artboard.");
        return frameTarget(doc, targets[ids[0]]);
      }
      function artboardChoices(doc) {
        const current = doc.selectedPage, pages = (doc.pages || []).slice(), choices = [], seen = {};
        const ordered = current ? [current].concat(pages.filter((page) => page.id !== current.id)) : pages;
        for (const page of ordered) {
          const layers = (page.layers || []).slice().reverse();
          for (const layer of layers) {
            if (!layer || !layer.isFrame || !layer.frame) continue;
            let label = (layer.name || "Artboard") + "  \xB7  " + Math.round(layer.frame.width) + "\xD7" + Math.round(layer.frame.height);
            if (current && page.id !== current.id) label += "  \xB7  " + (page.name || "Page");
            seen[label] = (seen[label] || 0) + 1;
            if (seen[label] > 1) label += " (" + seen[label] + ")";
            choices.push({ label, target: frameTarget(doc, layer) });
          }
        }
        return choices;
      }
      function touchedArtboard(doc) {
        for (const selected of doc.selectedLayers && doc.selectedLayers.layers || []) {
          let layer = selected;
          while (layer && layer.parent && layer.parent.type !== "Page") layer = layer.parent;
          if (layer && layer.isFrame && layer.parent) return layer.id;
        }
        return null;
      }
      module.exports = { selectedTarget, artboardChoices, touchedArtboard };
    }
  });

  // src/follow.js
  var require_follow = __commonJS({
    "src/follow.js"(exports, module) {
      var { selectedTarget } = require_target();
      var ROOT_METADATA = /^\.(frame|name|nameIsFixed|isSelected|selected|isLocked|locked|exportOptions|layerListExpandedType|horizontalRulerData|verticalRulerData)(\.|\[|$)/;
      var NESTED_METADATA = /\.(name|nameIsFixed|isSelected|selected|isLocked|locked|exportOptions|layerListExpandedType|horizontalRulerData|verticalRulerData)(\.|\[|$)/;
      function artworkChange(path) {
        const match = /^pages\[(\d+)\]\.layers\[(\d+)\](.+)$/.exec(String(path));
        if (!match) return null;
        const suffix = match[3];
        if (ROOT_METADATA.test(suffix) || NESTED_METADATA.test(suffix)) return null;
        return { page: Number(match[1]), index: Number(match[2]) };
      }
      function hasArtworkChange(changes) {
        return changes.some((change) => !!artworkChange(change.path));
      }
      function findEditedTarget(doc, changes) {
        if (!doc) return null;
        const affected = {};
        for (const change of changes) {
          const hit = artworkChange(change.path);
          if (!hit) continue;
          const page = doc.pages[hit.page], layer2 = page && page.layers[hit.index];
          if (layer2 && layer2.isFrame) affected[layer2.id] = layer2;
        }
        const ids = Object.keys(affected);
        let layer;
        if (ids.length === 1) layer = affected[ids[0]];
        else if (ids.length > 1) {
          try {
            layer = affected[selectedTarget(doc).layerId];
          } catch (_) {
          }
        }
        return layer ? { documentId: doc.id, layerId: layer.id, name: layer.name, width: layer.frame.width, height: layer.frame.height } : null;
      }
      function onlyTouches(doc, changes, layerId) {
        let layer;
        try {
          layer = doc && doc.getLayerWithID(layerId);
        } catch (_) {
          layer = null;
        }
        if (!layer || !layer.parent) return false;
        let page = -1;
        try {
          page = doc.pages.findIndex((p) => p.id === layer.parent.id);
        } catch (_) {
          return false;
        }
        const index = layer.index;
        return changes.every((change) => {
          const hit = artworkChange(change.path);
          return !hit || hit.page === page && hit.index === index;
        });
      }
      module.exports = { findEditedTarget, hasArtworkChange, artworkChange, onlyTouches };
    }
  });

  // src/session.js
  var require_session = __commonJS({
    "src/session.js"(exports, module) {
      var fs = require_sketch_io();
      var path = __require("path");
      function id() {
        return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
      }
      var MAC = null;
      function setMac(tag) {
        MAC = tag && /^[a-z0-9]{2,12}$/.test(tag) ? tag : null;
      }
      var OWN = /^frames-([a-z0-9]{2,12})\.json$/;
      function ownFile(mac) {
        return "frames-" + mac + ".json";
      }
      function writeAtomic(session, name, text) {
        const temporary = path.join(session.folder, "session-" + id() + ".tmp");
        session.io.writeFileSync(temporary, text, "utf8");
        try {
          session.io.renameSync(temporary, path.join(session.folder, name));
        } catch (error) {
          try {
            session.io.unlinkSync(temporary);
          } catch (_) {
          }
          throw error;
        }
      }
      var untag = ({ mac: _mac, ...frame }) => frame;
      function persist(session, manifest) {
        const { frames, ...shared } = manifest;
        const common = JSON.stringify({ ...shared, frames: frames.filter((frame) => !frame.mac) });
        if (common !== session.written) {
          writeAtomic(session, "session.json", common);
          session.written = common;
        }
        if (session.mac) {
          const own = JSON.stringify({ version: 1, mac: session.mac, frames: frames.filter((frame) => frame.mac === session.mac).map(untag) });
          if (own !== session.ownWritten) {
            writeAtomic(session, ownFile(session.mac), own);
            session.ownWritten = own;
          }
        }
        session.manifest = manifest;
      }
      function refreshFrames(session) {
        try {
          const fresh = loadSession(session.folder);
          session.manifest = { ...session.manifest, frames: fresh.manifest.frames };
        } catch (_) {
        }
        return session;
      }
      function byTime(frames) {
        return frames.map((frame, i) => ({ frame, i })).sort((a, b) => (a.frame.capturedAt || 0) - (b.frame.capturedAt || 0) || a.i - b.i).map((x) => x.frame);
      }
      function nextFile(session, format) {
        const m = session.manifest, mac = session.mac;
        let n = (mac ? m.frames.filter((frame) => frame.mac === mac).length : m.frames.length) + 1, file;
        do {
          file = "frame-" + (mac ? mac + "-" : "") + String(n++).padStart(6, "0") + "." + format;
        } while (session.io.existsSync(path.join(session.folder, file)));
        return file;
      }
      function newFrame(session, file, timestamp) {
        const m = session.manifest;
        return { file, capturedAt: timestamp, layerId: m.layerId, ...session.mac ? { mac: session.mac } : {} };
      }
      var FORMATS = { png: "png", jpg: "jpg" };
      function frameFormat(manifest) {
        return manifest && manifest.frameFormat === "jpg" ? "jpg" : "png";
      }
      function safeName(text) {
        return String(text || "").replace(/[\/:]+/g, "-").replace(/[\u0000-\u001f]/g, "").replace(/^[.\s]+/, "").trim().slice(0, 80) || "Untitled";
      }
      function uniquePath(folder, base, extension = "") {
        let candidate = path.join(folder, base + extension), n = 2;
        while (fs.existsSync(candidate)) candidate = path.join(folder, base + " " + n++ + extension);
        return candidate;
      }
      function recordingFolder(session) {
        return session.manifest && session.manifest.layout === "recording" ? path.dirname(session.folder) : session.folder;
      }
      function trashTarget(session, entries) {
        const frames = session.folder, parent = recordingFolder(session);
        if (parent === frames || path.basename(frames) !== "Frames") return frames;
        const others = entries.map(String).filter((name) => !name.includes("/") && name !== "Frames" && !name.startsWith(".") && !/\.mp4$/i.test(name));
        return others.length ? frames : parent;
      }
      function movePlan(session, entries, destination) {
        const from = trashTarget(session, entries), dest = path.resolve(String(destination));
        if (dest === from || dest.startsWith(from + "/")) throw Error("Choose a folder outside the recording\u2019s own folder.");
        if (path.dirname(from) === dest) return null;
        if (from === session.folder && session.manifest && session.manifest.layout === "recording") {
          const container = uniquePath(dest, path.basename(recordingFolder(session)));
          return { from, container, to: path.join(container, "Frames"), frames: path.join(container, "Frames") };
        }
        const to = uniquePath(dest, path.basename(from));
        return { from, container: null, to, frames: from === session.folder ? to : path.join(to, path.relative(from, session.folder)) };
      }
      function createSession(root, target, options = {}) {
        if (!Number.isFinite(target.width) || !Number.isFinite(target.height) || target.width <= 0 || target.height <= 0) throw Error("Invalid artboard dimensions.");
        const format = FORMATS[options.frameFormat] || "png";
        let folder, layout = {};
        if (options.title) {
          const recording = uniquePath(root, safeName(options.title + (options.stamp ? " \u2014 " + options.stamp : "")));
          fs.mkdirSync(recording);
          folder = path.join(recording, "Frames");
          fs.mkdirSync(folder);
          layout = { layout: "recording", title: safeName(options.title) };
        } else {
          const name = String(target.name || "Artboard").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 60);
          folder = path.join(root, name + "-" + id());
          fs.mkdirSync(folder);
        }
        const session = { folder, io: fs, mac: MAC, manifest: { version: 1, documentId: target.documentId, layerId: target.layerId, name: target.name, width: target.width, height: target.height, intervalMs: 5e3, fps: 10, holdSeconds: 2, state: "paused", frames: [], createdAt: Date.now(), frameFormat: format, ...layout } };
        persist(session, session.manifest);
        return session;
      }
      var SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
      var PIXEL_CHUNKS = ["IHDR", "PLTE", "tRNS", "IDAT"];
      function invalid() {
        return Error("Captured image is not a valid PNG.");
      }
      function pngInfo(bytes) {
        if (!bytes || bytes.length < 33) throw invalid();
        for (let i = 0; i < SIGNATURE.length; i++) if (bytes[i] !== SIGNATURE[i]) throw invalid();
        const u32 = (at) => bytes[at] * 16777216 + (bytes[at + 1] << 16) + (bytes[at + 2] << 8) + bytes[at + 3];
        const chunks = [];
        let offset = 8, width = 0, height = 0, ended = false;
        while (offset + 12 <= bytes.length) {
          const length = u32(offset), start = offset + 8, end = start + length;
          if (end + 4 > bytes.length) throw invalid();
          const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
          if (type === "IHDR") {
            width = u32(start);
            height = u32(start + 4);
          }
          if (PIXEL_CHUNKS.includes(type)) chunks.push({ start: offset + 4, end });
          offset = end + 4;
          if (type === "IEND") {
            ended = true;
            break;
          }
        }
        if (!ended || !width || !height) throw invalid();
        return { width, height, bytes, chunks };
      }
      function invalidJpeg() {
        return Error("Captured image is not a valid JPEG.");
      }
      function jpegInfo(bytes) {
        if (!bytes || bytes.length < 4 || bytes[bytes.length - 2] !== 255 || bytes[bytes.length - 1] !== 217) throw invalidJpeg();
        return { ...jpegDimensions(bytes), bytes };
      }
      function jpegDimensions(bytes) {
        if (!bytes || bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216) throw invalidJpeg();
        let offset = 2;
        while (offset + 9 < bytes.length) {
          if (bytes[offset] !== 255) throw invalidJpeg();
          const marker = bytes[offset + 1];
          if (marker === 255) {
            offset++;
            continue;
          }
          if (marker === 1 || marker >= 208 && marker <= 215) {
            offset += 2;
            continue;
          }
          const length = bytes[offset + 2] << 8 | bytes[offset + 3];
          if (marker >= 192 && marker <= 207 && marker !== 196 && marker !== 200 && marker !== 204) {
            const height = bytes[offset + 5] << 8 | bytes[offset + 6], width = bytes[offset + 7] << 8 | bytes[offset + 8];
            if (!width || !height) throw invalidJpeg();
            return { width, height };
          }
          if (length < 2) throw invalidJpeg();
          offset += 2 + length;
        }
        throw invalidJpeg();
      }
      function imageInfo(bytes, format) {
        return format === "jpg" ? jpegInfo(bytes) : pngInfo(bytes);
      }
      function completeImage(tail, format) {
        if (!tail || tail.length < 12) return false;
        const n = tail.length;
        if (format === "jpg") return tail[n - 2] === 255 && tail[n - 1] === 217;
        return String.fromCharCode(tail[n - 8], tail[n - 7], tail[n - 6], tail[n - 5]) === "IEND";
      }
      function imageSize(bytes, format) {
        if (format !== "jpg") {
          if (!bytes || bytes.length < 24) throw invalid();
          for (let i = 0; i < SIGNATURE.length; i++) if (bytes[i] !== SIGNATURE[i]) throw invalid();
          if (String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]) !== "IHDR") throw invalid();
          const u32 = (at) => bytes[at] * 16777216 + (bytes[at + 1] << 16) + (bytes[at + 2] << 8) + bytes[at + 3];
          return { width: u32(16), height: u32(20) };
        }
        return jpegDimensions(bytes);
      }
      function sameImage(a, b) {
        if (!a || !b || a.width !== b.width || a.height !== b.height) return false;
        if (a.chunks && b.chunks) return samePixels(a, b);
        if (a.chunks || b.chunks || a.bytes.length !== b.bytes.length) return false;
        for (let i = 0; i < a.bytes.length; i++) if (a.bytes[i] !== b.bytes[i]) return false;
        return true;
      }
      function samePixels(a, b) {
        if (!a || a.width !== b.width || a.height !== b.height || a.chunks.length !== b.chunks.length) return false;
        for (let c = 0; c < a.chunks.length; c++) {
          const x = a.chunks[c], y = b.chunks[c], length = x.end - x.start;
          if (length !== y.end - y.start) return false;
          for (let i = 0; i < length; i++) if (a.bytes[x.start + i] !== b.bytes[y.start + i]) return false;
        }
        return true;
      }
      function appendNativeFrame(session, frame, timestamp) {
        const m = session.manifest, format = frameFormat(m);
        try {
          if (!completeImage(frame.tail(), format)) throw format === "jpg" ? invalidJpeg() : invalid();
          let picture;
          try {
            picture = imageSize(frame.header(), format);
          } catch (_) {
            picture = imageSize(frame.bytes(), format);
          }
          if (m.pixelWidth && (picture.width !== m.pixelWidth || picture.height !== m.pixelHeight)) throw Error("Image dimensions changed. Restore the original artboard size.");
          const last = m.frames.length ? path.join(session.folder, m.frames[m.frames.length - 1].file) : null;
          if (last && frame.sameAs(last)) return { retained: false, count: m.frames.length };
          if (format === "png") {
            const current = pngInfo(frame.bytes());
            let previous = null;
            if (last) {
              try {
                previous = pngInfo(session.io.readFileSync(last));
              } catch (_) {
                previous = null;
              }
            }
            if (previous && samePixels(previous, current)) return { retained: false, count: m.frames.length };
          }
          const file = nextFile(session, format);
          frame.moveTo(path.join(session.folder, file));
          const next = { ...m, ...openEnd(m), pixelWidth: picture.width, pixelHeight: picture.height, frames: m.frames.concat(newFrame(session, file, timestamp)) };
          persist(session, next);
          session.previous = null;
          return { retained: true, count: next.frames.length };
        } finally {
          frame.discard();
        }
      }
      function appendFrame(session, bytes, timestamp) {
        if (bytes && bytes.native) return appendNativeFrame(session, bytes, timestamp);
        const m = session.manifest, format = frameFormat(m), picture = imageInfo(bytes, format);
        if (m.pixelWidth && (picture.width !== m.pixelWidth || picture.height !== m.pixelHeight)) throw Error("Image dimensions changed. Restore the original artboard size.");
        if (!session.previous && m.frames.length) {
          try {
            session.previous = imageInfo(session.io.readFileSync(path.join(session.folder, m.frames[m.frames.length - 1].file)), format);
          } catch (_) {
            session.previous = null;
          }
        }
        if (sameImage(session.previous, picture)) return { retained: false, count: m.frames.length };
        const file = nextFile(session, format);
        session.io.writeFileSync(path.join(session.folder, file), bytes, { flag: "wx" });
        const next = { ...m, ...openEnd(m), pixelWidth: picture.width, pixelHeight: picture.height, frames: m.frames.concat(newFrame(session, file, timestamp)) };
        persist(session, next);
        session.previous = picture;
        return { retained: true, count: next.frames.length };
      }
      function setSessionState(session, state, error, extra = {}) {
        persist(session, { ...session.manifest, state, error: error || null, updatedAt: Date.now(), ...extra });
      }
      function retargetSession(session, target, timestamp) {
        const m = session.manifest;
        if (target.documentId !== m.documentId || target.width !== m.width || target.height !== m.height) throw Error("Incompatible artboard.");
        const history = m.targetHistory || [{ layerId: m.layerId, name: m.name, startedAt: m.createdAt }];
        persist(session, { ...m, layerId: target.layerId, name: target.name, targetHistory: history.concat({ layerId: target.layerId, name: target.name, startedAt: timestamp }) });
      }
      function saveEdit(session, edit) {
        const { edit: _old, ...rest } = session.manifest;
        const keep = edit && (edit.from || edit.to || edit.leftOut && edit.leftOut.length);
        persist(session, keep ? { ...rest, edit: { from: edit.from || null, to: edit.to || null, leftOut: (edit.leftOut || []).slice() } } : rest);
      }
      function openEnd(m) {
        return m.edit && (m.edit.to || Number.isInteger(m.edit.end)) ? { edit: { ...m.edit, to: null, end: null } } : {};
      }
      function bindDocument(session, documentId, documentKey) {
        persist(session, { ...session.manifest, documentId, documentKey });
      }
      function loadSession(folder) {
        const text = fs.readFileSync(path.join(folder, "session.json"), "utf8"), m = JSON.parse(text);
        if (m.version !== 1 || !Number.isFinite(m.width) || m.width <= 0 || !Number.isFinite(m.height) || m.height <= 0 || !Array.isArray(m.frames) || m.fps !== 10 || m.holdSeconds !== 2) throw Error("Unsupported or invalid session manifest.");
        const seen = {}, ext = frameFormat(m) === "jpg" ? "jpg" : "png";
        const shared = new RegExp("^frame-\\d{6,}\\." + ext + "$"), tagged = (mac) => new RegExp("^frame-" + mac + "-\\d{6,}\\." + ext + "$");
        const check = (frame, pattern, strict) => {
          if (!frame || !pattern.test(frame.file) || seen[frame.file]) {
            if (strict) throw Error("Invalid frame path in session.");
            return false;
          }
          const file = path.join(folder, frame.file);
          if (!fs.existsSync(file)) {
            if (strict) throw Error("Missing frame: " + frame.file);
            return false;
          }
          if (fs.lstatSync(file).isSymbolicLink()) throw Error("Invalid frame path: symbolic link.");
          seen[frame.file] = true;
          return true;
        };
        for (const frame of m.frames) check(frame, shared, true);
        let frames = m.frames.slice(), ownWritten;
        for (const name of fs.readdirSync(folder).map(String).filter((name2) => OWN.test(name2)).sort()) {
          const mac = name.match(OWN)[1], mine = mac === MAC;
          let list;
          try {
            const raw = fs.readFileSync(path.join(folder, name), "utf8");
            list = JSON.parse(raw);
            if (mine) ownWritten = raw;
          } catch (error) {
            if (mine) throw error;
            continue;
          }
          if (!list || list.version !== 1 || list.mac !== mac || !Array.isArray(list.frames)) {
            if (mine) throw Error("Invalid frame list: " + name);
            continue;
          }
          for (const frame of list.frames) if (check(frame, tagged(mac), mine)) frames.push({ ...frame, mac });
        }
        return { folder, manifest: { ...m, frames: byTime(frames) }, io: fs, mac: MAC, written: text, ownWritten };
      }
      module.exports = { refreshFrames, setMac, ownFile, movePlan, trashTarget, saveEdit, createSession, appendFrame, imageSize, loadSession, setSessionState, retargetSession, bindDocument, pngInfo, jpegInfo, frameFormat, recordingFolder, uniquePath, safeName, id };
    }
  });

  // src/naming.js
  var require_naming = __commonJS({
    "src/naming.js"(exports, module) {
      var path = __require("path");
      var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      function stamp(date = /* @__PURE__ */ new Date()) {
        const d = date instanceof Date ? date : new Date(date), pad = (n) => String(n).padStart(2, "0");
        return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear() + " " + pad(d.getHours()) + "." + pad(d.getMinutes());
      }
      function documentName(documentPath) {
        if (!documentPath) return "Untitled";
        let name = String(documentPath);
        try {
          name = decodeURIComponent(name);
        } catch (_) {
        }
        return path.basename(name).replace(/\.sketch(cloud)?$/i, "").trim() || "Untitled";
      }
      function recordingTitle(documentPath, artboardName) {
        const doc = documentName(documentPath), artboard = String(artboardName || "").trim() || "Artboard";
        return doc.toLowerCase() === artboard.toLowerCase() ? artboard : doc + " \u2014 " + artboard;
      }
      var LEGACY_FOLDER = /-[0-9a-z]{6,10}-[0-9a-z]{6,8}$/;
      var LEGACY_VIDEO = /^timelapse-[0-9a-z]{6,10}-[0-9a-z]{6,8}\.mp4$/;
      module.exports = { stamp, documentName, recordingTitle, LEGACY_FOLDER, LEGACY_VIDEO };
    }
  });

  // src/control.js
  var require_control = __commonJS({
    "src/control.js"(exports, module) {
      var KEY = "recordingsV2";
      var QUEUE = "requestsV2";
      var TERMINAL = ["stopped", "error", "suspended"];
      function live(status) {
        return !!status && !TERMINAL.includes(status.state);
      }
      function recordings(settings) {
        return settings.sessionVariable(KEY) || {};
      }
      var LEGACY = { key: "recorder", queue: "requests" };
      function legacy(settings) {
        const status = settings.sessionVariable(LEGACY.key);
        return live(status) && status.token ? { ...status, legacy: true } : null;
      }
      function forget(settings, token) {
        const all = { ...recordings(settings) };
        delete all[token];
        settings.setSessionVariable(KEY, all);
        const queues = { ...settings.sessionVariable(QUEUE) || {} };
        delete queues[token];
        settings.setSessionVariable(QUEUE, queues);
      }
      function setStatus(settings, token, status) {
        settings.setSessionVariable(KEY, { ...recordings(settings), [token]: status });
      }
      function recordingFor(settings, documentId) {
        const all = Object.values(recordings(settings)).filter((s) => s && s.documentId === documentId);
        return all.find(live) || all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0] || null;
      }
      function latestEnded(settings) {
        return Object.values(recordings(settings)).filter((s) => s && ["suspended", "error"].includes(s.state) && s.folder).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0] || null;
      }
      function liveFor(settings, documentId) {
        const status = recordingFor(settings, documentId);
        if (live(status)) return status;
        const old = legacy(settings);
        return old && old.documentId === documentId ? old : null;
      }
      function liveRecordings(settings) {
        const old = legacy(settings);
        return [...Object.values(recordings(settings)).filter(live), ...old ? [old] : []];
      }
      function claim(settings, token, documentId) {
        if (liveFor(settings, documentId)) throw Error("This document is already recording. Pause or finish it from its indicator first.");
        const kept = {};
        for (const [key, status] of Object.entries(recordings(settings))) if (!(status && status.documentId === documentId)) kept[key] = status;
        settings.setSessionVariable(KEY, { ...kept, [token]: { token, state: "starting", count: 0, documentId, updatedAt: Date.now() } });
        const queues = settings.sessionVariable(QUEUE) || {};
        settings.setSessionVariable(QUEUE, { ...queues, [token]: [] });
      }
      function enqueue(settings, token, action, target) {
        const old = legacy(settings);
        if (old && old.token === token) {
          const list = settings.sessionVariable(LEGACY.queue) || [];
          settings.setSessionVariable(LEGACY.queue, [...list, { token, action, ...target ? { target } : {} }]);
          return;
        }
        const status = recordings(settings)[token];
        if (!live(status)) throw Error("No active recording. Use Export Time-lapse Video for previous frames.");
        const queues = settings.sessionVariable(QUEUE) || {}, requests = (queues[token] || []).slice();
        const previous = requests[requests.length - 1];
        if (action === "follow" && previous && previous.action === "follow" && previous.target.layerId === target.layerId) return;
        requests.push({ token, action, ...target ? { target } : {} });
        settings.setSessionVariable(QUEUE, { ...queues, [token]: requests });
      }
      function drain(settings, token) {
        if (!live(recordings(settings)[token])) return [];
        const queues = settings.sessionVariable(QUEUE) || {}, requests = queues[token] || [];
        if (!requests.length) return [];
        settings.setSessionVariable(QUEUE, { ...queues, [token]: [] });
        return requests.filter((r) => r.token === token);
      }
      function pending(settings) {
        return Object.values(settings.sessionVariable(QUEUE) || {}).reduce((n, list) => n + (list ? list.length : 0), 0);
      }
      module.exports = { forget, claim, enqueue, drain, setStatus, recordings, recordingFor, liveFor, liveRecordings, latestEnded, pending, live, KEY, QUEUE, TERMINAL };
    }
  });

  // src/tidy.js
  var require_tidy = __commonJS({
    "src/tidy.js"(exports, module) {
      var fs = require_sketch_io();
      var path = __require("path");
      var { loadSession, setSessionState, uniquePath, safeName } = require_session();
      var { stamp, recordingTitle, LEGACY_FOLDER, LEGACY_VIDEO } = require_naming();
      var { recordings, setStatus } = require_control();
      var INDEX = "documentRecordingsV1";
      function videoAge(name) {
        return parseInt(name.split("-")[1], 36) || 0;
      }
      function tidyLegacyNames(settings, { activeFolders = [], log: log2 = () => {
      } } = {}) {
        const index = settings.settingForKey(INDEX) || {}, renamed = {};
        const folders = [...new Set(Object.values(index).filter((r) => r && r.folder).map((r) => r.folder))];
        for (const folder of folders) {
          if (activeFolders.includes(folder) || !LEGACY_FOLDER.test(path.basename(folder))) continue;
          try {
            if (!fs.existsSync(path.join(folder, "session.json"))) continue;
            const session = loadSession(folder), m = session.manifest;
            const record = Object.values(index).find((r) => r && r.folder === folder && r.path);
            const title = recordingTitle(record && record.path, m.name);
            setSessionState(session, m.state, m.error, { title });
            const videos = fs.readdirSync(folder).filter((name) => LEGACY_VIDEO.test(name)).sort((a, b) => videoAge(a) - videoAge(b));
            for (const video of videos) fs.renameSync(path.join(folder, video), uniquePath(folder, safeName(title), ".mp4"));
            const next = uniquePath(path.dirname(folder), safeName(title + " \u2014 " + stamp(m.createdAt || Date.now())));
            fs.renameSync(folder, next);
            renamed[folder] = next;
          } catch (e) {
            log2("Could not rename " + folder + ": " + String(e.message || e));
          }
        }
        if (Object.keys(renamed).length) {
          const latest = settings.settingForKey(INDEX) || {}, updated = {};
          for (const [key, record] of Object.entries(latest)) updated[key] = record && renamed[record.folder] ? { ...record, folder: renamed[record.folder] } : record;
          settings.setSettingForKey(INDEX, updated);
          const last = settings.settingForKey("lastSession");
          if (renamed[last]) settings.setSettingForKey("lastSession", renamed[last]);
          if (settings.sessionVariable) {
            for (const [token, status] of Object.entries(recordings(settings))) if (status && renamed[status.folder]) setStatus(settings, token, { ...status, folder: renamed[status.folder] });
          }
        }
        return renamed;
      }
      module.exports = { tidyLegacyNames };
    }
  });

  // src/disk.js
  var require_disk = __commonJS({
    "src/disk.js"(exports, module) {
      var LOW_SPACE = 1e9;
      var MARGIN = 2e8;
      function formatBytes(n) {
        n = Math.max(0, Number(n) || 0);
        if (n < 1e9) return Math.round(n / 1e6) + " MB";
        const gb = n / 1e9;
        return (gb < 10 ? Math.round(gb * 10) / 10 : Math.round(gb)) + " GB";
      }
      function lowSpaceMessage(free) {
        return "Your disk is almost full (" + formatBytes(free) + " left), so recording is paused. Free up some space, then Resume.";
      }
      function videoSpaceNeeded({ width, height, seconds }) {
        return Math.max(4e6, width * height * 4) / 8 * seconds * 1.25 + MARGIN;
      }
      function videoSpaceError(need, free) {
        const e = Error("Not enough disk space to make the video: it needs about " + formatBytes(need) + " and " + formatBytes(free) + " is free. Free up some space, then use Export Time-lapse Video.");
        e.lowSpace = true;
        return e;
      }
      function readFree(freeSpace, folder) {
        try {
          const n = freeSpace(folder);
          return Number.isFinite(n) ? n : null;
        } catch (_) {
          return null;
        }
      }
      module.exports = { LOW_SPACE, formatBytes, lowSpaceMessage, videoSpaceNeeded, videoSpaceError, readFree };
    }
  });

  // src/recorder.js
  var require_recorder = __commonJS({
    "src/recorder.js"(exports, module) {
      var { appendFrame, setSessionState, retargetSession } = require_session();
      var { LOW_SPACE, lowSpaceMessage, readFree } = require_disk();
      var INTERVAL_MS = 5e3;
      var SETTLE_MS = 2e3;
      var MAX_WAIT_MS = 2e4;
      var MAX_IDLE_WAIT_MS = 45e3;
      function createRecorder({ session, capture, resolveTarget, clock = Date.now, notify = () => {
      }, documentIsOpen = () => true, lastChangeAt = null, isIdle = () => true, freeSpace = () => null }) {
        let state = session.manifest.finishedAt || session.manifest.state === "stopped" ? "stopped" : "paused", error = null, pending = null, finishing = false, nextAt = 0, disposed = false;
        let sampledAt = -Infinity, waitingSince = null;
        function due(now) {
          if (!lastChangeAt) return now >= nextAt;
          const changed = Number(lastChangeAt()) || 0;
          if (!(changed >= sampledAt)) {
            waitingSince = null;
            return false;
          }
          if (waitingSince === null) waitingSince = now;
          return now >= nextAt && (now - changed >= SETTLE_MS || now - waitingSince >= MAX_WAIT_MS) && (isIdle() || now - waitingSince >= MAX_IDLE_WAIT_MS);
        }
        function transition(next, message, extra = {}) {
          state = next;
          error = message || null;
          try {
            setSessionState(session, state, error, extra);
          } catch (e) {
            state = "error";
            error = String(e.message || e);
          }
          if (error) notify(error);
        }
        function sample() {
          if (pending) return pending;
          const run = async () => {
            try {
              const target = resolveTarget(session.manifest.documentId, session.manifest.layerId);
              if (!target) {
                transition("error", "The recorded artboard or document is no longer open. Saved frames are safe.");
                return;
              }
              if (target.width !== session.manifest.width || target.height !== session.manifest.height) {
                transition("paused", "Artboard dimensions changed. Restore the original size to resume, or Finish the saved frames.");
                return;
              }
              const free = readFree(freeSpace, session.folder);
              if (free !== null && free < LOW_SPACE) {
                transition("paused", lowSpaceMessage(free));
                return;
              }
              const started = clock();
              sampledAt = started + 1;
              waitingSince = null;
              const bytes = await capture(target);
              appendFrame(session, bytes, clock());
              session.lastCaptureMs = clock() - started;
            } catch (e) {
              if (e && e.overflow) transition("paused", String(e.message));
              else transition("error", String(e.message || e));
            }
          };
          pending = run().finally(() => {
            pending = null;
          });
          return pending;
        }
        async function suspend() {
          if (disposed || finishing) return;
          const resumeState = state === "paused" ? "paused" : "recording";
          disposed = true;
          if (pending) await pending;
          if (state !== "error") transition("suspended", null, { resumeState });
        }
        return {
          suspend,
          async restore() {
            if (session.manifest.finishedAt || session.manifest.state === "stopped") throw Error("This recording is finished. Start a new recording.");
            const paused = session.manifest.state === "paused" || session.manifest.state === "suspended" && session.manifest.resumeState === "paused";
            transition(paused ? "paused" : "recording");
            if (state === "recording") await sample();
            nextAt = clock() + INTERVAL_MS;
          },
          async start() {
            if (disposed || finishing || state === "stopped") return;
            transition("recording");
            if (state === "recording") await sample();
            nextAt = clock() + INTERVAL_MS;
          },
          async tick() {
            if (!disposed && !finishing && !documentIsOpen(session.manifest.documentId)) {
              await suspend();
              return;
            }
            if (disposed || finishing || state !== "recording" || pending || !due(clock())) return;
            await sample();
            nextAt = clock() + INTERVAL_MS;
          },
          // A snapshot now, if recording (Finish takes one before its review window).
          async capture() {
            if (disposed || finishing) return;
            if (pending) await pending;
            if (state === "recording" && documentIsOpen(session.manifest.documentId)) {
              await sample();
              nextAt = clock() + INTERVAL_MS;
            }
          },
          pause() {
            if (state === "recording") transition("paused");
          },
          async resume() {
            if (disposed || finishing || state !== "paused") return;
            transition("recording");
            if (state === "recording") await sample();
            nextAt = clock() + INTERVAL_MS;
          },
          async follow(target) {
            if (disposed || finishing || !["recording", "paused"].includes(state) || target.documentId !== session.manifest.documentId || target.layerId === session.manifest.layerId) return;
            if (pending) await pending;
            if (disposed || finishing || state === "error") return;
            try {
              const next = resolveTarget(target.documentId, target.layerId), m = session.manifest;
              if (!next || next.width !== m.width || next.height !== m.height) return;
              const old = resolveTarget(m.documentId, m.layerId);
              if (state === "recording" && old && old.width === m.width && old.height === m.height) await sample();
              if (disposed || finishing || state === "error") return;
              retargetSession(session, { ...target, width: next.width, height: next.height }, clock());
              if (state === "recording") await sample();
              nextAt = clock() + INTERVAL_MS;
              if (state !== "error") notify("Recording now follows " + target.name + ".");
            } catch (e) {
              transition("error", String(e.message || e));
            }
          },
          async finish({ sample: last = true } = {}) {
            if (disposed) return session;
            finishing = true;
            if (pending) await pending;
            if (last && state === "recording" && documentIsOpen(session.manifest.documentId)) await sample();
            transition("stopped", null, { finishedAt: clock(), resumeState: null });
            if (state === "error") {
              finishing = false;
              throw Error(error);
            }
            disposed = true;
            return session;
          },
          dispose() {
            if (!disposed && (state === "recording" || state === "paused")) transition("suspended", null, { resumeState: state });
            disposed = true;
          },
          status() {
            return { documentId: session.manifest.documentId, layerId: session.manifest.layerId, width: session.manifest.width, height: session.manifest.height, state, error, count: session.manifest.frames.length, folder: session.folder, name: session.manifest.name, lastCaptureMs: session.lastCaptureMs || 0 };
          }
        };
      }
      module.exports = { createRecorder, INTERVAL_MS, SETTLE_MS, MAX_WAIT_MS, MAX_IDLE_WAIT_MS };
    }
  });

  // src/overflow.js
  var require_overflow = __commonJS({
    "src/overflow.js"(exports, module) {
      function artboardCrop(artboard, layers, image, expected = null) {
        const x0 = artboard.x, y0 = artboard.y;
        const own = { width: Math.ceil(x0 + artboard.width) - Math.floor(x0), height: Math.ceil(y0 + artboard.height) - Math.floor(y0) };
        if (image.width === own.width && image.height === own.height) return { crop: null };
        if (expected && image.width === expected.width && image.height === expected.height) return { crop: null };
        let minX = x0, minY = y0, maxX = x0 + artboard.width, maxY = y0 + artboard.height;
        for (const l of layers) {
          if (l.hidden) continue;
          minX = Math.min(minX, x0 + l.x);
          minY = Math.min(minY, y0 + l.y);
          maxX = Math.max(maxX, x0 + l.x + l.width);
          maxY = Math.max(maxY, y0 + l.y + l.height);
        }
        const left = Math.floor(minX), top = Math.floor(minY);
        if (Math.ceil(maxX) - left !== image.width || Math.ceil(maxY) - top !== image.height) return { unknown: true };
        return { crop: { x: Math.floor(x0) - left, y: Math.floor(y0) - top, ...own } };
      }
      function overflowMessage(name, image, artboard) {
        return "Layers outside \u201C" + name + "\u201D make its image bigger (" + image.width + "\xD7" + image.height + " instead of " + artboard.width + "\xD7" + artboard.height + "). Turn on Clip Content, or move them inside the artboard, then Resume.";
      }
      module.exports = { artboardCrop, overflowMessage };
    }
  });

  // src/sketch-adapter.js
  var require_sketch_adapter = __commonJS({
    "src/sketch-adapter.js"(exports, module) {
      var sketch = __require("sketch");
      var { artboardCrop, overflowMessage } = require_overflow();
      var { imageSize } = require_session();
      function resolveTarget(documentId, layerId) {
        const doc = sketch.getDocuments().find((d) => d.id === documentId);
        const layer = doc && doc.getLayerWithID(layerId);
        if (!layer) return null;
        return { layer, width: layer.frame.width, height: layer.frame.height };
      }
      function captureOptions(format) {
        return format === "jpg" ? { formats: "jpg", compression: 0.9, scales: "1", output: false, trimmed: false } : { formats: "png", scales: "1", output: false, trimmed: false, saveForWeb: true };
      }
      function capture(target, format, folder, expected = null) {
        if (!folder) throw Error("No recording folder to capture into.");
        const files = NSFileManager.defaultManager(), scratch = folder + "/.capture";
        files.removeItemAtPath_error(scratch, null);
        sketch.export(target.layer, { ...captureOptions(format), output: scratch, overwriting: true });
        const found = files.subpathsAtPath(scratch);
        let file = null;
        for (let i = 0; found && i < found.count(); i++) {
          const sub = String(found.objectAtIndex(i));
          if (sub.toLowerCase().endsWith("." + format)) {
            file = scratch + "/" + sub;
            break;
          }
        }
        if (!file) {
          files.removeItemAtPath_error(scratch, null);
          throw Error("Sketch didn\u2019t export the frame.");
        }
        try {
          fitToArtboard(target, file, format, expected);
        } catch (e) {
          files.removeItemAtPath_error(scratch, null);
          throw e;
        }
        return nativeFrame(file, scratch);
      }
      function fitToArtboard(target, file, format, expected) {
        const layer = target.layer, frame = layer.frame;
        const image = exportedSize(file, format);
        const layers = (layer.layers || []).map((l) => ({ x: l.frame.x, y: l.frame.y, width: l.frame.width, height: l.frame.height, hidden: !!l.hidden }));
        const fit = artboardCrop({ x: frame.x, y: frame.y, width: frame.width, height: frame.height }, layers, image, expected);
        if (!fit.crop && !fit.unknown) return;
        if (fit.unknown) {
          const e = Error(overflowMessage(layer.name || "the artboard", image, { width: Math.round(frame.width), height: Math.round(frame.height) }));
          e.overflow = true;
          throw e;
        }
        const rep = NSBitmapImageRep.imageRepWithData(NSData.dataWithContentsOfFile(file));
        if (!rep) throw Error("Sketch didn\u2019t export the frame.");
        cropImage(rep, fit.crop, file, format);
      }
      function exportedSize(file, format) {
        const handle = NSFileHandle.fileHandleForReadingAtPath(file);
        if (!handle) throw Error("Sketch didn\u2019t export the frame.");
        let header;
        try {
          header = Buffer.from(handle.readDataOfLength(65536));
        } finally {
          handle.closeFile();
        }
        try {
          return imageSize(header, format);
        } catch (_) {
          const data = NSData.dataWithContentsOfFile(file);
          if (!data) throw Error("Sketch didn\u2019t export the frame.");
          return imageSize(Buffer.from(data), format);
        }
      }
      function cropImage(rep, crop, file, format) {
        const blank = NSBitmapImageRep.alloc().initWithBitmapDataPlanes_pixelsWide_pixelsHigh_bitsPerSample_samplesPerPixel_hasAlpha_isPlanar_colorSpaceName_bytesPerRow_bitsPerPixel(null, crop.width, crop.height, 8, 4, true, false, "NSCalibratedRGBColorSpace", 0, 0);
        let out = blank;
        try {
          out = blank.bitmapImageRepByRetaggingWithColorSpace(rep.colorSpace()) || blank;
        } catch (_) {
          out = blank;
        }
        const height = Number(rep.pixelsHigh());
        rep.setSize(NSMakeSize(Number(rep.pixelsWide()), height));
        out.setSize(NSMakeSize(crop.width, crop.height));
        NSGraphicsContext.saveGraphicsState();
        try {
          const context = NSGraphicsContext.graphicsContextWithBitmapImageRep(out);
          NSGraphicsContext.setCurrentContext(context);
          rep.drawInRect_fromRect_operation_fraction_respectFlipped_hints(NSMakeRect(0, 0, crop.width, crop.height), NSMakeRect(crop.x, height - crop.y - crop.height, crop.width, crop.height), 1, 1, false, null);
          context.flushGraphics();
        } finally {
          NSGraphicsContext.restoreGraphicsState();
        }
        const properties = format === "jpg" ? NSDictionary.dictionaryWithObject_forKey(0.9, "NSImageCompressionFactor") : NSDictionary.dictionary();
        const data = out.representationUsingType_properties(format === "jpg" ? 3 : 4, properties);
        if (!data || !data.writeToFile_atomically(file, true)) throw Error("Sketch didn\u2019t export the frame.");
      }
      function nativeFrame(file, scratch) {
        const files = NSFileManager.defaultManager();
        const open = () => {
          const handle = NSFileHandle.fileHandleForReadingAtPath(file);
          if (!handle) throw Error("Sketch didn\u2019t export the frame.");
          return handle;
        };
        return {
          native: true,
          header() {
            const handle = open();
            try {
              return Buffer.from(handle.readDataOfLength(65536));
            } finally {
              handle.closeFile();
            }
          },
          tail() {
            const handle = open();
            try {
              const end = Number(handle.seekToEndOfFile());
              handle.seekToFileOffset(Math.max(0, end - 16));
              return Buffer.from(handle.readDataToEndOfFile());
            } finally {
              handle.closeFile();
            }
          },
          bytes() {
            const data = NSData.dataWithContentsOfFile(file);
            if (!data) throw Error("Sketch didn\u2019t export the frame.");
            return Buffer.from(data);
          },
          sameAs(other) {
            const a = NSData.dataWithContentsOfFile(other), b = NSData.dataWithContentsOfFile(file);
            return !!(a && b && a.isEqualToData(b));
          },
          moveTo(destination) {
            const error = MOPointer.alloc().init();
            if (!files.moveItemAtPath_toPath_error(file, destination, error)) throw Error("Unable to save " + destination + ": " + (error.value() ? String(error.value().localizedDescription()) : "move failed"));
          },
          discard() {
            files.removeItemAtPath_error(scratch, null);
          }
        };
      }
      function freeSpace(folder) {
        try {
          const values = NSURL.fileURLWithPath(folder).resourceValuesForKeys_error(["NSURLVolumeAvailableCapacityForImportantUsageKey"], null);
          const important = values && values.objectForKey("NSURLVolumeAvailableCapacityForImportantUsageKey");
          if (important != null && Number.isFinite(Number(important))) return Number(important);
        } catch (_) {
        }
        try {
          const attributes = NSFileManager.defaultManager().attributesOfFileSystemForPath_error(folder, null), free = attributes && attributes.objectForKey("NSFileSystemFreeSize");
          return free != null && Number.isFinite(Number(free)) ? Number(free) : null;
        } catch (_) {
          return null;
        }
      }
      function documentIsOpen(documentId) {
        return sketch.getDocuments().some((d) => d.id === documentId);
      }
      function trashFolder(folder) {
        const ok = NSFileManager.defaultManager().trashItemAtURL_resultingItemURL_error(NSURL.fileURLWithPath(folder), null, null);
        if (!ok) throw Error("Couldn\u2019t move " + folder + " to the Trash.");
      }
      function moveFolder(from, to) {
        const error = MOPointer.alloc().init();
        if (!NSFileManager.defaultManager().moveItemAtPath_toPath_error(from, to, error)) {
          const e = error.value();
          throw Error(e ? String(e.localizedDescription()) : "Couldn\u2019t move " + from + ".");
        }
      }
      module.exports = { resolveTarget, capture, captureOptions, documentIsOpen, freeSpace, trashFolder, moveFolder };
    }
  });

  // src/entry-policy.js
  var require_entry_policy = __commonJS({
    "src/entry-policy.js"(exports, module) {
      var INDEX = "documentRecordingsV1";
      function lookup(settings, documentId) {
        return (settings.settingForKey(INDEX) || {})[documentId] || null;
      }
      function write(settings, documentId, record) {
        settings.setSettingForKey(INDEX, { ...settings.settingForKey(INDEX) || {}, [documentId]: record });
      }
      function rememberSession(settings, session, documentPath, born = null) {
        const record = { folder: session.folder, path: documentPath || null, ...born ? { born } : {} };
        write(settings, session.manifest.documentKey || session.manifest.documentId, record);
        if (documentPath) write(settings, "path:" + documentPath, record);
      }
      function rememberFinished(settings, session) {
        const index = settings.settingForKey(INDEX) || {};
        for (const [key, record] of Object.entries(index)) if (record && record.folder === session.folder) write(settings, key, { ...record, finished: true });
      }
      function moveFolder(settings, from, to) {
        const index = settings.settingForKey(INDEX) || {};
        for (const [key, record] of Object.entries(index)) if (record && record.folder === from) write(settings, key, { ...record, folder: to, finished: false });
      }
      function forgetFolder(settings, folder) {
        const index = settings.settingForKey(INDEX) || {};
        for (const [key, record] of Object.entries(index)) if (record && record.folder === folder) write(settings, key, { ...record, finished: true });
      }
      function rememberDismissal(settings, documentId, documentPath, born = null) {
        const record = { dismissed: true, path: documentPath || null, ...born ? { born } : {} };
        write(settings, documentId, record);
        if (documentPath) write(settings, "path:" + documentPath, record);
      }
      function entryAction({ event, hasTarget, mode = "ask", record, manifest, seen = false, busy = false }) {
        if (busy || seen || mode === "manual") return "none";
        if (record && record.folder) {
          if (!manifest && !record.finished) return "recover";
          if (manifest && !manifest.finishedAt && manifest.state !== "stopped") {
            if (manifest.state === "error") return "recover";
            if (manifest.state === "paused" || manifest.resumeState === "paused" && manifest.state === "suspended") return "restore-paused";
            return mode === "auto" ? "resume" : "prompt-resume";
          }
        }
        if (record && record.dismissed || event !== "edit" || !hasTarget) return "none";
        return mode === "auto" ? "start-new" : "prompt-new";
      }
      module.exports = { entryAction, lookup, rememberSession, rememberDismissal, rememberFinished, moveFolder, forgetFolder };
    }
  });

  // src/video-plan.js
  var require_video_plan = __commonJS({
    "src/video-plan.js"(exports, module) {
      var FPS = 10;
      var HOLD = 2;
      var SHORT = 30;
      var SHORT_FPS = 30;
      function fullPlan(count) {
        return { frames: Array.from({ length: count }, (_, i) => ({ index: i, start: i / FPS })), end: count / FPS + HOLD };
      }
      function needsShort(count) {
        return count / FPS + HOLD > SHORT;
      }
      function shortPlan(count) {
        const room = SHORT - HOLD, most = room * SHORT_FPS;
        if (count <= most) {
          const step = room / count;
          return { frames: Array.from({ length: count }, (_, i) => ({ index: i, start: i * step })), end: SHORT };
        }
        return { frames: Array.from({ length: most }, (_, i) => ({ index: Math.round(i * (count - 1) / (most - 1)), start: i / SHORT_FPS })), end: SHORT };
      }
      module.exports = { fullPlan, shortPlan, needsShort, FPS, HOLD, SHORT, SHORT_FPS };
    }
  });

  // src/review.js
  var require_review = __commonJS({
    "src/review.js"(exports, module) {
      var { FPS, HOLD, SHORT, needsShort } = require_video_plan();
      var number = (file) => {
        const m = /(\d+)\.\w+$/.exec(String(file));
        return m ? Number(m[1]) : NaN;
      };
      function normalEdit(edit, frames) {
        const e = edit && typeof edit === "object" ? edit : {}, count = frames.length, last = count - 1;
        let start = 0, end = null;
        if (typeof e.from === "string") {
          const n = number(e.from), i = frames.findIndex((f) => number(f.file) >= n);
          start = i < 0 ? last : i;
        } else if (Number.isInteger(e.start) && e.start > 0) start = Math.min(e.start, last);
        if (typeof e.to === "string") {
          const n = number(e.to);
          let i = -1;
          frames.forEach((f, j) => {
            if (number(f.file) <= n) i = j;
          });
          end = i >= 0 && i < last ? i : null;
        } else if (Number.isInteger(e.end) && e.end < last) end = Math.max(e.end, 0);
        start = Math.max(start, 0);
        if (end !== null && end < start) end = null;
        const leftOut = Array.isArray(e.leftOut) ? [...new Set(e.leftOut.filter((f) => typeof f === "string"))] : [];
        return { start, end, leftOut };
      }
      function stored(edit, frames) {
        return { from: edit.start > 0 ? frames[edit.start].file : null, to: edit.end !== null ? frames[edit.end].file : null, leftOut: edit.leftOut.slice() };
      }
      function isEdited(edit) {
        return !!edit && (edit.start > 0 || edit.end !== null || edit.leftOut.length > 0);
      }
      function kindOf(frames, edit, i) {
        if (i < edit.start || edit.end !== null && i > edit.end) return "trimmed";
        return edit.leftOut.includes(frames[i].file) ? "out" : "kept";
      }
      function keptFrames(manifest) {
        const frames = manifest.frames || [], edit = normalEdit(manifest.edit, frames), out = new Set(edit.leftOut);
        return frames.filter((f, i) => i >= edit.start && (edit.end === null || i <= edit.end) && !out.has(f.file));
      }
      function runs(frames, edit) {
        const list = [];
        for (let i = 0; i < frames.length; i++) {
          const kind = kindOf(frames, edit, i), last = list[list.length - 1];
          if (last && last.kind === kind) last.to = i;
          else list.push({ from: i, to: i, kind });
        }
        return list;
      }
      function startAt(edit, i) {
        return { ...edit, start: i, end: edit.end !== null && edit.end < i ? null : edit.end };
      }
      function endAt(edit, i, count) {
        return { ...edit, end: i >= count - 1 ? null : i, start: edit.start > i ? 0 : edit.start };
      }
      function toggle(edit, file) {
        return { ...edit, leftOut: edit.leftOut.includes(file) ? edit.leftOut.filter((f) => f !== file) : edit.leftOut.concat(file) };
      }
      var seconds = (s) => (Math.round(s * 10) / 10).toFixed(1).replace(/\.0$/, "") + " s";
      function summary(frames, edit) {
        const kept = frames.filter((_, i) => kindOf(frames, edit, i) === "kept").length;
        if (!kept) return { kept, text: "Every snapshot is left out. Put some back to make a video." };
        const of = kept === frames.length ? kept === 1 ? "1 snapshot" : kept + " snapshots" : kept + " of " + frames.length + " snapshots";
        return { kept, text: of + " \xB7 " + seconds(kept / FPS + HOLD) + " video" + (needsShort(kept) ? " and a " + SHORT + "-second version" : "") };
      }
      function clock(ms) {
        if (!Number.isFinite(ms)) return "";
        const d = new Date(ms), two = (n) => String(n).padStart(2, "0");
        return two(d.getHours()) + ":" + two(d.getMinutes());
      }
      function position(frames, edit, i) {
        const kind = kindOf(frames, edit, i), time = clock(frames[i] && frames[i].capturedAt);
        return "Snapshot " + (i + 1) + " of " + frames.length + (time ? " \xB7 " + time : "") + (kind === "out" ? " \xB7 Left out" : kind === "trimmed" ? " \xB7 Trimmed" : "");
      }
      function playFrom(frames, edit, at) {
        const kept = [];
        for (let i = 0; i < frames.length; i++) if (kindOf(frames, edit, i) === "kept") kept.push(i);
        if (!kept.length) return null;
        const next = kept.find((i) => i >= at);
        return next === void 0 || next === kept[kept.length - 1] ? kept[0] : next;
      }
      function playNext(frames, edit, at) {
        for (let i = at + 1; i < frames.length; i++) if (kindOf(frames, edit, i) === "kept") return i;
        return null;
      }
      function playAdvance(frames, edit, at, steps) {
        let i = at;
        for (let k = 0; k < steps; k++) {
          const next = playNext(frames, edit, i);
          if (next === null) return { at: i, ended: true };
          i = next;
        }
        return { at: i, ended: false };
      }
      var PLAY_INTERVAL = 1 / FPS;
      module.exports = { playFrom, playNext, playAdvance, PLAY_INTERVAL, normalEdit, stored, isEdited, kindOf, keptFrames, runs, startAt, endAt, toggle, summary, position, clock };
    }
  });

  // src/video.js
  var require_video = __commonJS({
    "src/video.js"(exports, module) {
      var fs = require_sketch_io();
      var path = __require("path");
      var { id, loadSession, recordingFolder, uniquePath, safeName } = require_session();
      var { fullPlan, shortPlan, needsShort, FPS, HOLD, SHORT } = require_video_plan();
      var { keptFrames } = require_review();
      var { videoSpaceNeeded, videoSpaceError, readFree } = require_disk();
      var BLOCKED = "In System Settings \u203A Privacy & Security, click Open Anyway for \u201Ctimelapse-encoder\u201D, then use Export Time-lapse Video. Your frames are safe.";
      function videoPath(session, suffix = "") {
        const m = session.manifest, name = safeName(m.title || m.name || "Time-lapse");
        return uniquePath(recordingFolder(session), (suffix ? name.slice(0, 80 - suffix.length).trim() : name) + suffix, ".mp4");
      }
      function videoSize(m) {
        const width = Math.ceil(m.pixelWidth / 2) * 2, height = Math.ceil(m.pixelHeight / 2) * 2;
        if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw Error("Invalid video dimensions.");
        return { width, height };
      }
      function runEncoder(encoderPath, spawn, job, jobFile, { timeoutMs = 6e4 + job.frames.length * 1e3 } = {}) {
        fs.writeFileSync(jobFile, JSON.stringify(job), "utf8");
        return new Promise((resolve, reject) => {
          let stderr = "", settled = false;
          const failed = (e) => {
            if (!settled) {
              settled = true;
              reject(e);
            }
          };
          let child;
          try {
            child = spawn(encoderPath, [jobFile]);
          } catch (e) {
            failed(e);
            return;
          }
          const timer = setTimeout(() => {
            try {
              child.kill("SIGKILL");
            } catch (_) {
            }
            failed(Error("Video encoding took too long and was stopped."));
          }, timeoutMs);
          const settle = () => clearTimeout(timer);
          child.on("error", (e) => {
            settle();
            failed(e);
          });
          if (child.stderr) child.stderr.on("data", (chunk) => {
            stderr = (stderr + String(chunk)).slice(-32e3);
          });
          if (child.stdout) child.stdout.on("data", () => {
          });
          child.on("close", (code, signal) => {
            settle();
            if (settled) return;
            settled = true;
            if ((signal || code === 9) && !stderr.trim()) reject(Error("macOS stopped the plugin\u2019s video encoder from running (" + signal + "). " + BLOCKED));
            else if (code !== 0) reject(Error("Video encoding failed (" + (code === null ? signal : code) + "). " + stderr.trim()));
            else if (!fs.existsSync(job.output) || fs.statSync(job.output).size === 0) reject(Error("The encoder produced no video."));
            else resolve();
          });
          if (child.stdin) child.stdin.end();
        });
      }
      async function exportVideo(session, { encoderPath, spawn, freeSpace = () => null }) {
        session = loadSession(session.folder);
        const m = session.manifest;
        if (!m.frames.length) throw Error("No frames have been saved in this session.");
        const kept = keptFrames(m), count = kept.length;
        if (!count) throw Error("Every snapshot is left out of this recording. Put some back in the review window to make a video.");
        if (!encoderPath || encoderPath[0] !== "/" || !fs.existsSync(encoderPath)) throw Error("The video encoder is missing from the plugin. Reinstall Artboard Time-lapse, then use Export Time-lapse Video.");
        const size = videoSize(m), free = readFree(freeSpace, session.folder);
        if (free !== null) {
          const need = videoSpaceNeeded({ ...size, seconds: fullPlan(count).end + (needsShort(count) ? shortPlan(count).end : 0) });
          if (free < need) throw videoSpaceError(need, free);
        }
        const staging = path.join(session.folder, ".encoding-" + id());
        fs.mkdirSync(staging);
        try {
          const files = kept.map((f) => path.join(session.folder, f.file));
          const make = async (plan, name) => {
            const output = path.join(staging, name + ".mp4");
            await runEncoder(encoderPath, spawn, { output, ...size, end: plan.end, frames: plan.frames.map((f) => ({ file: files[f.index], start: f.start })) }, path.join(staging, name + ".json"));
            return output;
          };
          const full = await make(fullPlan(count), "full"), short = needsShort(count) ? await make(shortPlan(count), "short") : null;
          const result = { path: videoPath(session), short: null };
          fs.renameSync(full, result.path);
          if (short) {
            result.short = videoPath(session, " \u2014 " + SHORT + " s");
            fs.renameSync(short, result.short);
          }
          return result;
        } catch (e) {
          try {
            fs.writeFileSync(path.join(session.folder, "encoding-error.log"), String(e.stack || e), "utf8");
          } catch (_) {
          }
          throw e;
        } finally {
          try {
            for (const file of fs.readdirSync(staging)) fs.unlinkSync(path.join(staging, file));
            fs.rmdirSync(staging);
          } catch (_) {
          }
        }
      }
      module.exports = { exportVideo, runEncoder, videoPath, fullPlan, shortPlan, needsShort, FPS, HOLD, SHORT };
    }
  });

  // src/native-ui.js
  var require_native_ui = __commonJS({
    "src/native-ui.js"(exports, module) {
      var asyncAPI = __require("sketch/async");
      var timers = __require("timers");
      var OFFER = {
        width: 360,
        margin: 20,
        titleGap: 4,
        checkGap: 14,
        buttonGap: 20,
        button: { w: 96, h: 28 },
        between: 10,
        // The "Save in" row: a label, the folder menu, and below it where the folder lives.
        save: { gap: 14, label: 62, popup: 22, caption: 14, captionGap: 3 }
      };
      function offerText({ resume, name }) {
        const title = resume ? "Continue this recording?" : "Record this exploration?";
        const quoted = "\u201C" + String(name || "This document") + "\u201D";
        const body = resume ? "Add today\u2019s work to the time-lapse of " + quoted + "." : "Save your work on " + quoted + " as a time-lapse you can watch back.";
        return { title, body, accept: resume ? "Continue" : "Record", always: "Always start and continue automatically" };
      }
      function centreOver(frame, size, screen) {
        const box = frame || screen;
        const n = (v) => Number(v);
        return { x: Math.round(n(box.origin.x) + (n(box.size.width) - n(size.width)) / 2), y: Math.round(n(box.origin.y) + (n(box.size.height) - n(size.height)) / 2) };
      }
      function saveIn({ destination, savedIn, top, x, w, y }) {
        const S = OFFER.save, views = [];
        const label = NSTextField.labelWithString(destination ? "Save in" : "Saved in");
        label.setFont(NSFont.systemFontOfSize(12));
        label.setTextColor(NSColor.secondaryLabelColor());
        label.setFrame(NSMakeRect(x, y(top + 3, 16), S.label, 16));
        views.push(label);
        const caption = NSTextField.labelWithString("");
        caption.setFont(NSFont.systemFontOfSize(11));
        caption.setTextColor(NSColor.tertiaryLabelColor());
        caption.setLineBreakMode(4);
        caption.setFrame(NSMakeRect(x + S.label, y(top + S.popup + S.captionGap, S.caption), w - S.label, S.caption));
        views.push(caption);
        if (!destination) {
          const value = NSTextField.labelWithString(String(savedIn.title || ""));
          value.setFont(NSFont.systemFontOfSize(12));
          value.setLineBreakMode(5);
          value.setFrame(NSMakeRect(x + S.label, y(top + 3, 16), w - S.label, 16));
          value.setToolTip(String(savedIn.path || ""));
          views.push(value);
          caption.setStringValue(String(savedIn.where || ""));
          return { views, folder: () => null };
        }
        const folders = destination.folders.slice();
        let selected = 0;
        const popup = NSPopUpButton.alloc().initWithFrame_pullsDown(NSMakeRect(x + S.label - 3, y(top, S.popup), w - S.label + 6, S.popup), false);
        try {
          popup.setControlSize(1);
          popup.setFont(NSFont.systemFontOfSize(12));
        } catch (_) {
        }
        const icon = (folder) => {
          try {
            const image = NSWorkspace.sharedWorkspace().iconForFile(folder);
            image.setSize(NSMakeSize(16, 16));
            return image;
          } catch (_) {
            return null;
          }
        };
        function rebuild() {
          popup.removeAllItems();
          const titles = destination.titles(folders);
          folders.forEach((folder, i) => {
            popup.addItemWithTitle(String(titles[i]));
            const item = popup.lastItem();
            item.setToolTip(String(folder));
            const image = icon(folder);
            if (image) item.setImage(image);
          });
          if (folders.length) popup.menu().addItem(NSMenuItem.separatorItem());
          popup.addItemWithTitle("Choose\u2026");
          popup.selectItemAtIndex(selected);
          caption.setStringValue(folders[selected] ? String(destination.where(folders[selected])) : "");
        }
        popup.setCOSJSTargetFunction(() => {
          const index = Number(popup.indexOfSelectedItem());
          if (index >= 0 && index < folders.length) {
            selected = index;
            rebuild();
            return;
          }
          const picked = destination.choose();
          if (picked) {
            const at = folders.indexOf(picked);
            if (at >= 0) folders.splice(at, 1);
            folders.unshift(picked);
            selected = 0;
          }
          rebuild();
        });
        rebuild();
        views.push(popup);
        return { views, folder: () => folders[selected] || null };
      }
      function offer({ resume = false, name, getWindow, isAvailable, isVisible, onAccept, onDismiss, destination = null, savedIn = null, manual = false }) {
        const O = OFFER, W = O.width, M = O.margin, text = offerText({ resume, name }), textX = M, textW = W - M * 2;
        const fiber = asyncAPI.createFiber();
        let closed = false, timer, shown = false;
        const field = (value, { size = 13, weight = 0, secondary = false, wrap = false } = {}) => {
          const f = wrap ? NSTextField.wrappingLabelWithString(String(value)) : NSTextField.labelWithString(String(value));
          f.setFont(weight ? NSFont.systemFontOfSize_weight(size, weight) : NSFont.systemFontOfSize(size));
          if (secondary) f.setTextColor(NSColor.secondaryLabelColor());
          if (wrap) {
            f.setPreferredMaxLayoutWidth(textW);
            f.setMaximumNumberOfLines(3);
            try {
              f.cell().setTruncatesLastVisibleLine(true);
            } catch (_) {
            }
          }
          return f;
        };
        const title = field(text.title, { size: 15, weight: 0.4 }), body = field(text.body, { size: 12, secondary: true, wrap: true });
        let bodyH = 32;
        try {
          bodyH = Math.min(48, Math.ceil(Number(body.fittingSize().height)) || 32);
        } catch (_) {
        }
        const always = manual ? null : NSButton.alloc().initWithFrame(NSMakeRect(0, 0, textW, 18));
        if (always) {
          always.setButtonType(3);
          always.setTitle(text.always);
          try {
            always.setControlSize(1);
            always.setFont(NSFont.systemFontOfSize(11));
          } catch (_) {
          }
        }
        const S = O.save, saveRow = destination || savedIn ? S.popup + S.captionGap + S.caption : 0, checkRow = manual ? 0 : 18;
        const titleTop = M + 2, bodyTop = titleTop + 20 + O.titleGap, saveTop = bodyTop + bodyH + S.gap;
        const checkTop = saveRow ? saveTop + saveRow + O.checkGap : bodyTop + bodyH + O.checkGap, buttonTop = checkTop + checkRow + (checkRow ? O.buttonGap : O.buttonGap - O.checkGap);
        const H = buttonTop + O.button.h + M, y = (t, h) => H - t - h;
        const window = NSPanel.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0, 0, W, H), 1 | 128 | 1 << 15, 2, false);
        window.setTitle("Artboard Time-lapse");
        window.setFloatingPanel(true);
        window.setHidesOnDeactivate(true);
        window.setReleasedWhenClosed(false);
        try {
          window.setTitlebarAppearsTransparent(true);
          window.setTitleVisibility(1);
          window.setMovableByWindowBackground(true);
          for (const kind of [0, 1, 2]) {
            const b = window.standardWindowButton(kind);
            if (b) b.setHidden(true);
          }
        } catch (_) {
        }
        const content = window.contentView();
        title.setFrame(NSMakeRect(textX, y(titleTop, 20), textW, 20));
        title.setLineBreakMode(4);
        content.addSubview(title);
        body.setFrame(NSMakeRect(textX, y(bodyTop, bodyH), textW, bodyH));
        content.addSubview(body);
        if (always) {
          always.setFrame(NSMakeRect(textX, y(checkTop, 18), textW, 18));
          content.addSubview(always);
        }
        const save = saveRow ? saveIn({ destination, savedIn, top: saveTop, x: textX, w: textW, y }) : null;
        if (save) for (const view of save.views) content.addSubview(view);
        const bw = O.button.w, bh = O.button.h, by = y(buttonTop, bh);
        const make = (label, x, key, callback) => {
          const b = NSButton.alloc().initWithFrame(NSMakeRect(x, by, bw, bh));
          b.setTitle(label);
          b.setBezelStyle(1);
          b.setKeyEquivalent(key);
          b.setCOSJSTargetFunction(callback);
          content.addSubview(b);
          return b;
        };
        function close() {
          if (closed) return;
          closed = true;
          if (timer !== void 0) timers.clearInterval(timer);
          window.orderOut(null);
          window.close();
          fiber.cleanup();
        }
        fiber.onCleanup(() => {
          if (timer !== void 0) timers.clearInterval(timer);
          if (!closed) {
            closed = true;
            window.orderOut(null);
            window.close();
          }
        });
        make("Not now", W - M - bw * 2 - O.between, "\x1B", () => {
          close();
          onDismiss();
        });
        make(text.accept, W - M - bw, "\r", () => {
          const automatic = !!always && Number(always.state()) === 1, folder = save ? save.folder() : null;
          close();
          if (isAvailable()) onAccept(automatic, folder);
        });
        function place() {
          let frame = null;
          try {
            const w = getWindow && getWindow();
            frame = w ? w.frame() : null;
          } catch (_) {
            frame = null;
          }
          let screen;
          try {
            screen = NSScreen.mainScreen().visibleFrame();
          } catch (_) {
            screen = { origin: { x: 0, y: 0 }, size: { width: W, height: H } };
          }
          const at = centreOver(frame, { width: W, height: H }, screen);
          window.setFrameOrigin(NSMakePoint(at.x, at.y));
        }
        const appActive = () => {
          try {
            return !!NSApp.isActive();
          } catch (_) {
            return true;
          }
        };
        function show() {
          if (!shown) {
            place();
            shown = true;
          }
          window.orderFrontRegardless();
        }
        timer = timers.setInterval(() => {
          if (closed) return;
          if (!isAvailable()) {
            close();
            return;
          }
          if (isVisible()) {
            if (!window.isVisible() && appActive()) show();
          } else {
            window.orderOut(null);
            shown = false;
          }
        }, 500);
        show();
        return { close };
      }
      var MODES = [["ask", "Ask before recording"], ["auto", "Record automatically"], ["manual", "Only when I start it"]];
      var MODE_NOTES = {
        ask: "Your first edit in a document asks whether to record it.",
        auto: "Recording starts on your first edit and continues when you reopen a document.",
        manual: "Nothing starts on its own. Use Plugins \u203A Artboard Time-lapse \u203A Start Recording."
      };
      var SETTINGS = { buttonGap: 8, width: 480, margin: 20, header: 16, headerGap: 6, sectionGap: 18, row: 44, tallRow: 58, inset: 14, radius: 10, button: { w: 88, h: 28 } };
      function folderParts(folder, home) {
        if (!folder) return { name: "Not chosen yet", where: "Chosen on your first recording." };
        const parts = String(folder).split("/").filter(Boolean), name = parts.pop() || folder;
        let where = "/" + parts.join("/");
        try {
          home = home || String(NSHomeDirectory());
        } catch (_) {
          home = null;
        }
        if (home && (where === home || where.startsWith(home + "/"))) where = "~" + where.slice(home.length);
        return { name, where };
      }
      function buildSettings({ mode = "ask", root = null, deleteFrames = false, lossless = false, chooseFolder, showFolder }) {
        const S = SETTINGS, W = S.width, M = S.margin, boxW = W - M * 2;
        const sections = [{ title: "Recording", rows: [S.row], note: true }, { title: "Default folder", rows: [S.tallRow] }, { title: "Frames", rows: [S.tallRow, S.tallRow] }];
        let top = M;
        const placed = sections.map((section) => {
          const header = top;
          top += S.header + S.headerGap;
          const box = top;
          const h = section.rows.reduce((a, b) => a + b, 0);
          top += h;
          let note3 = null;
          if (section.note) {
            note3 = top + 6;
            top += 6 + 28;
          }
          top += section.note ? S.sectionGap - 6 : S.sectionGap;
          return { ...section, header, box, h, note: note3 };
        });
        const H = top - S.sectionGap + M + S.button.h + M;
        const y = (t, h) => H - t - h;
        const view = NSView.alloc().initWithFrame(NSMakeRect(0, 0, W, H));
        const label = (value, x, t, w, h, { size = 13, weight = 0, secondary = false, wrap = false } = {}) => {
          const field = wrap ? NSTextField.wrappingLabelWithString(String(value)) : NSTextField.labelWithString(String(value));
          field.setFont(weight ? NSFont.systemFontOfSize_weight(size, weight) : NSFont.systemFontOfSize(size));
          if (secondary) field.setTextColor(NSColor.secondaryLabelColor());
          field.setFrame(NSMakeRect(x, y(t, h), w, h));
          return field;
        };
        const group = (section) => {
          view.addSubview(label(section.title, M + 2, section.header, boxW, S.header, { size: 13, weight: 0.3 }));
          const box = NSBox.alloc().initWithFrame(NSMakeRect(M, y(section.box, section.h), boxW, section.h));
          box.setBoxType(4);
          box.setTitlePosition(0);
          box.setBorderWidth(0);
          box.setCornerRadius(S.radius);
          box.setContentViewMargins(NSMakeSize(0, 0));
          let fill = null;
          try {
            fill = NSColor.quaternarySystemFillColor();
          } catch (_) {
          }
          box.setFillColor(fill || NSColor.controlBackgroundColor());
          view.addSubview(box);
          const content = box.contentView();
          let rowTop = 0;
          const rows = [];
          section.rows.forEach((h, i) => {
            if (i > 0) {
              const line = NSBox.alloc().initWithFrame(NSMakeRect(S.inset, section.h - rowTop, boxW - S.inset * 2, 1));
              line.setBoxType(2);
              content.addSubview(line);
            }
            rows.push({ top: rowTop, h, at: (t, hh) => NSMakeRect(0, section.h - rowTop - t - hh, 0, hh) });
            rowTop += h;
          });
          const put = (row, v, x, t, w, hh) => {
            v.setFrame(NSMakeRect(x, section.h - row.top - t - hh, w, hh));
            content.addSubview(v);
            return v;
          };
          return { rows, put };
        };
        const rec = group(placed[0]), r0 = rec.rows[0];
        const modeLabel = label("When you edit a document", 0, 0, 0, 0);
        rec.put(r0, modeLabel, S.inset, Math.round((S.row - 17) / 2), 220, 17);
        const popup = NSPopUpButton.alloc().initWithFrame_pullsDown(NSMakeRect(0, 0, 10, 10), false);
        for (const [, title] of MODES) popup.addItemWithTitle(title);
        popup.selectItemAtIndex(Math.max(0, MODES.findIndex((m) => m[0] === mode)));
        popup.sizeToFit();
        const pw = Math.max(200, Number(popup.frame().size.width));
        rec.put(r0, popup, boxW - S.inset - pw + 3, Math.round((S.row - 25) / 2), pw, 25);
        const note2 = label("", M + 2, placed[0].note, boxW - 4, 30, { size: 11, secondary: true, wrap: true });
        view.addSubview(note2);
        const describe = () => note2.setStringValue(MODE_NOTES[MODES[Number(popup.indexOfSelectedItem())][0]]);
        describe();
        popup.setCOSJSTargetFunction(describe);
        const save = group(placed[1]), r1 = save.rows[0];
        let folder = root;
        const icon = NSImageView.alloc().initWithFrame(NSMakeRect(0, 0, 32, 32));
        save.put(r1, icon, S.inset - 2, Math.round((S.tallRow - 32) / 2), 32, 32);
        const change = NSButton.alloc().initWithFrame(NSMakeRect(0, 0, 10, 10));
        change.setTitle("Change\u2026");
        change.setBezelStyle(1);
        change.sizeToFit();
        const cw = Math.max(84, Number(change.frame().size.width));
        save.put(r1, change, boxW - S.inset - cw + 6, Math.round((S.tallRow - 28) / 2), cw, 28);
        const show = NSButton.alloc().initWithFrame(NSMakeRect(0, 0, 10, 10));
        show.setTitle("Show in Finder");
        show.setBezelStyle(1);
        show.sizeToFit();
        const sw = Number(show.frame().size.width);
        save.put(r1, show, boxW - S.inset - cw + 6 - sw - S.buttonGap, Math.round((S.tallRow - 28) / 2), sw, 28);
        const textX = S.inset + 38, textW = boxW - textX - (S.inset + cw + sw + S.buttonGap) - 4;
        const name = save.put(r1, label("", 0, 0, 0, 0, { weight: 0.23 }), textX, 10, textW, 17), where = save.put(r1, label("", 0, 0, 0, 0, { size: 11, secondary: true }), textX, 30, textW, 15);
        name.setLineBreakMode(5);
        where.setLineBreakMode(5);
        const showFolderInfo = () => {
          const parts = folderParts(folder);
          name.setStringValue(parts.name);
          where.setStringValue(parts.where);
          where.setToolTip(folder || "");
          name.setToolTip(folder || "");
          try {
            const ws = NSWorkspace.sharedWorkspace(), there = folder && NSFileManager.defaultManager().fileExistsAtPath(folder);
            icon.setImage(there ? ws.iconForFile(folder) : ws.iconForFileType("public.folder"));
          } catch (_) {
          }
          show.setHidden(!folder);
          const w = folder ? textW : boxW - textX - (S.inset + cw) - 4;
          for (const field of [name, where]) {
            const f = field.frame();
            field.setFrame(NSMakeRect(f.origin.x, f.origin.y, w, f.size.height));
          }
        };
        showFolderInfo();
        change.setCOSJSTargetFunction(() => {
          const picked = chooseFolder && chooseFolder();
          if (picked) {
            folder = picked;
            showFolderInfo();
          }
        });
        show.setCOSJSTargetFunction(() => {
          if (folder && showFolder) showFolder(folder);
        });
        const frames = group(placed[2]);
        const option = (row, title, detail, on) => {
          frames.put(row, label(title, 0, 0, 0, 0), S.inset, 10, boxW - S.inset * 2 - 60, 17);
          frames.put(row, label(detail, 0, 0, 0, 0, { size: 11, secondary: true }), S.inset, 30, boxW - S.inset * 2 - 60, 15);
          let toggle;
          try {
            toggle = NSSwitch.alloc().initWithFrame(NSMakeRect(0, 0, 38, 22));
          } catch (_) {
            toggle = NSButton.alloc().initWithFrame(NSMakeRect(0, 0, 22, 22));
            toggle.setButtonType(3);
            toggle.setTitle("");
          }
          toggle.setState(on ? 1 : 0);
          frames.put(row, toggle, boxW - S.inset - 38, Math.round((S.tallRow - 22) / 2), 38, 22);
          return toggle;
        };
        const remove = option(frames.rows[0], "Delete frames after the video is made", "Each recording folder then keeps only its video.", deleteFrames);
        const png = option(frames.rows[1], "Lossless frames (PNG)", "About four times larger. Applies to new recordings.", lossless);
        const bw = S.button.w, bh = S.button.h, bt = H - M - bh;
        const saveButton = NSButton.alloc().initWithFrame(NSMakeRect(W - M - bw, y(bt, bh), bw, bh));
        saveButton.setTitle("Save");
        saveButton.setBezelStyle(1);
        saveButton.setKeyEquivalent("\r");
        const cancel = NSButton.alloc().initWithFrame(NSMakeRect(W - M - bw * 2 - 10, y(bt, bh), bw, bh));
        cancel.setTitle("Cancel");
        cancel.setBezelStyle(1);
        cancel.setKeyEquivalent("\x1B");
        view.addSubview(saveButton);
        view.addSubview(cancel);
        const window = NSWindow.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0, 0, W, H), 1, 2, false);
        window.setTitle("Time-lapse Settings");
        window.setContentView(view);
        window.setReleasedWhenClosed(false);
        saveButton.setCOSJSTargetFunction(() => NSApp.stopModalWithCode(1e3));
        cancel.setCOSJSTargetFunction(() => NSApp.stopModalWithCode(1001));
        return { window, view, read: () => ({ mode: MODES[Number(popup.indexOfSelectedItem())][0], root: folder, deleteFrames: Number(remove.state()) === 1, lossless: Number(png.state()) === 1 }) };
      }
      function settingsWindow(options) {
        const { window, read } = buildSettings(options);
        window.center();
        try {
          const code = Number(NSApp.runModalForWindow(window));
          return code === 1e3 ? read() : null;
        } finally {
          window.orderOut(null);
          window.close();
        }
      }
      var REVIEW = {
        width: 780,
        margin: 20,
        top: 18,
        header: 54,
        gap: 12,
        strip: 48,
        overhang: 5,
        handle: 14,
        grab: 6,
        row: 28,
        divider: 16,
        minImage: 220,
        maxImage: 500,
        button: { w: 112, h: 28 },
        step: { w: 34, h: 28 },
        between: 8,
        footer: { w: 96, create: 120 }
      };
      function stripHit(x, { start, end, unit, pad, grab }) {
        const left = pad + start * unit, right = pad + (end + 1) * unit;
        const onStart = x >= left - pad && x <= left + grab, onEnd = x >= right - grab && x <= right + pad;
        if (onStart && onEnd) return Math.abs(x - (left - pad / 2)) <= Math.abs(x - (right + pad / 2)) ? "start" : "end";
        return onStart ? "start" : onEnd ? "end" : "scrub";
      }
      var clampTo = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      function stripIndex(x, { unit, pad, n }) {
        return clampTo(Math.floor((x - pad) / unit), 0, n - 1);
      }
      function stripBoundary(x, { unit, pad, n }) {
        return clampTo(Math.round((x - pad) / unit), 0, n);
      }
      function dragTrim(edit, which, x, geometry) {
        const n = geometry.n, b = stripBoundary(x, geometry), end = edit.end === null ? n - 1 : edit.end;
        if (which === "start") {
          const start = clampTo(b, 0, end);
          return { edit: { ...edit, start }, at: start };
        }
        const last = clampTo(b - 1, edit.start, n - 1);
        return { edit: { ...edit, end: last === n - 1 ? null : last }, at: last };
      }
      var FINE = { points: 10, hold: 0.45 };
      function fineX(x, { anchorX, anchorEdge, unit, fine = FINE.points }) {
        return anchorEdge + (x - anchorX) * Math.min(1, unit / fine);
      }
      var trimClass = null;
      var trimMouse = null;
      var note = (message) => {
        try {
          log("[Artboard Time-lapse] " + message);
        } catch (_) {
        }
      };
      function trimViewClass() {
        if (trimClass) return trimClass;
        const d = MOClassDescription.allocateDescriptionForClassWithName_superclass("ATLTrimStrip" + Date.now() + Math.floor(Math.random() * 1e6), NSView);
        const call = (name, arg) => {
          try {
            if (trimMouse && trimMouse[name]) trimMouse[name](arg);
          } catch (e) {
            note("Trim strip " + name + " failed: " + String(e && e.message || e));
          }
        };
        d.addInstanceMethodWithSelector_function(NSSelectorFromString("mouseDown:"), function(e) {
          call("down", e);
        });
        d.addInstanceMethodWithSelector_function(NSSelectorFromString("mouseDragged:"), function(e) {
          call("drag", e);
        });
        d.addInstanceMethodWithSelector_function(NSSelectorFromString("mouseUp:"), function(e) {
          call("up", e);
        });
        d.addInstanceMethodWithSelector_function(NSSelectorFromString("resetCursorRects"), function() {
          call("cursors");
        });
        trimClass = d.registerClass();
        return trimClass;
      }
      var tickClass = null;
      var reviewTick = null;
      function tickTarget() {
        if (!tickClass) {
          const d = MOClassDescription.allocateDescriptionForClassWithName_superclass("ATLReviewTicker" + Date.now() + Math.floor(Math.random() * 1e6), NSObject);
          d.addInstanceMethodWithSelector_function(NSSelectorFromString("tick:"), function() {
            try {
              if (reviewTick) reviewTick();
            } catch (e) {
              note("Playback tick failed: " + String(e && e.message || e));
            }
          });
          tickClass = d.registerClass();
        }
        return tickClass.new();
      }
      function reviewLayout(screenHeight) {
        const R = REVIEW, rest = R.top + R.header + R.gap + R.overhang * 2 + R.strip + R.gap + R.row + R.divider * 2 + R.row + R.margin;
        const image = Math.max(R.minImage, Math.min(R.maxImage, Math.floor(Number(screenHeight) - rest - 80)));
        const imageTop = R.top + R.header, stripTop = imageTop + image + R.gap + R.overhang, rowTop = stripTop + R.strip + R.overhang + R.gap;
        const dividerTop = rowTop + R.row + R.divider, footTop = dividerTop + 1 + R.divider;
        return { width: R.width, height: footTop + R.row + R.margin, image, imageTop, stripTop, rowTop, dividerTop, footTop };
      }
      function reviewSpan(frames) {
        const review = require_review(), n = frames.length, first = review.clock(frames[0] && frames[0].capturedAt), last = review.clock(frames[n - 1] && frames[n - 1].capturedAt);
        return (n === 1 ? "1 snapshot" : n + " snapshots") + (first ? " \xB7 " + first + (last && last !== first ? " \u2013 " + last : "") : "");
      }
      function loadImage(file) {
        try {
          const img = NSImage.alloc().initByReferencingFile(String(file));
          return img && img.isValid() ? img : null;
        } catch (_) {
          return null;
        }
      }
      function thumbnail(file, w, h) {
        const full = loadImage(file);
        if (!full) return null;
        const sw = Number(full.size().width), sh = Number(full.size().height);
        if (!(sw > 0 && sh > 0)) return null;
        const want = w / h, cw = sw / sh > want ? sh * want : sw, ch = sw / sh > want ? sh : sw / want;
        const small = NSImage.alloc().initWithSize(NSMakeSize(w, h));
        small.lockFocus();
        try {
          full.drawInRect_fromRect_operation_fraction(NSMakeRect(0, 0, w, h), NSMakeRect((sw - cw) / 2, (sh - ch) / 2, cw, ch), 2, 1);
        } finally {
          small.unlockFocus();
        }
        return small;
      }
      function buildReview({ name, folder, frames, edit: initial }) {
        const review = require_review();
        const R = REVIEW, M = R.margin, n = frames.length;
        let screenH = 900;
        try {
          screenH = Number(NSScreen.mainScreen().visibleFrame().size.height);
        } catch (_) {
        }
        const L = reviewLayout(screenH), W = L.width, H = L.height, y = (t, h) => H - t - h, innerW = W - M * 2;
        let edit = review.normalEdit(initial, frames), at = 0;
        const view = NSView.alloc().initWithFrame(NSMakeRect(0, 0, W, H));
        const text = (value, { size = 13, weight = 0, secondary = false, colour = null, align = 0 } = {}) => {
          const f = NSTextField.labelWithString(String(value));
          f.setFont(weight ? NSFont.systemFontOfSize_weight(size, weight) : NSFont.systemFontOfSize(size));
          if (secondary) f.setTextColor(NSColor.secondaryLabelColor());
          if (colour) f.setTextColor(colour);
          f.setAlignment(align);
          f.setLineBreakMode(4);
          return f;
        };
        const put = (v, x, top2, w, h, parent = view, ph = H) => {
          v.setFrame(NSMakeRect(x, ph - top2 - h, w, h));
          parent.addSubview(v);
          return v;
        };
        const cg = (c) => c.CGColor();
        put(text(name || "Recording", { size: 15, weight: 0.4 }), M, R.top, innerW, 20);
        put(text(reviewSpan(frames) + " \xB7 Drag the yellow handles to trim, or leave out single snapshots. Your snapshots stay in the folder.", { size: 12, secondary: true }), M, R.top + 22, innerW, 16);
        const stage = NSView.alloc().initWithFrame(NSMakeRect(0, 0, innerW, L.image));
        stage.setWantsLayer(true);
        try {
          stage.layer().setBackgroundColor(cg(NSColor.quaternaryLabelColor()));
          stage.layer().setCornerRadius(10);
          stage.layer().setMasksToBounds(true);
        } catch (_) {
        }
        put(stage, M, L.imageTop, innerW, L.image);
        const image = NSImageView.alloc().initWithFrame(NSMakeRect(0, 0, innerW, L.image));
        image.setImageScaling(3);
        image.setImageFrameStyle(0);
        put(image, 0, 10, innerW, L.image - 20, stage, L.image);
        const pill = (colour) => {
          const v = NSView.alloc().initWithFrame(NSMakeRect(0, 0, 10, 22));
          v.setWantsLayer(true);
          try {
            v.layer().setBackgroundColor(cg(colour));
            v.layer().setCornerRadius(11);
          } catch (_) {
          }
          const t = text("", { size: 11, weight: 0.3, colour: NSColor.whiteColor() });
          v.addSubview(t);
          return { v, t };
        };
        const where = pill(NSColor.blackColor().colorWithAlphaComponent(0.6)), badge = pill(NSColor.systemRedColor());
        stage.addSubview(where.v);
        stage.addSubview(badge.v);
        const fit = (p, value, x, top2, centre = false) => {
          p.t.setStringValue(value);
          const w = Math.ceil(Number(p.t.fittingSize().width)) + 20;
          p.v.setFrame(NSMakeRect(centre ? Math.round((innerW - w) / 2) : x, L.image - top2 - 22, w, 22));
          p.t.setFrame(NSMakeRect(10, 3, w - 20, 15));
        };
        const P = R.handle, trimX = M, trimW = innerW, stripW = innerW - P * 2, unit = stripW / Math.max(n, 1), TH = R.strip + R.overhang * 2;
        const geometry = { unit, pad: P, n, grab: R.grab };
        const strip = NSView.alloc().initWithFrame(NSMakeRect(0, 0, stripW, R.strip));
        strip.setWantsLayer(true);
        try {
          strip.layer().setMasksToBounds(true);
          strip.layer().setBackgroundColor(cg(NSColor.quaternaryLabelColor()));
        } catch (_) {
        }
        put(strip, trimX + P, L.stripTop, stripW, R.strip);
        let aspect = 1;
        try {
          const first = loadImage(folder + "/" + frames[0].file);
          if (first) aspect = Number(first.size().width) / Number(first.size().height) || 1;
        } catch (_) {
        }
        const tileW = Math.max(24, Math.round(R.strip * aspect)), tiles = Math.ceil(stripW / tileW), thumbs = {};
        for (let k = 0; k < tiles; k++) {
          const i = Math.min(n - 1, Math.floor((k * tileW + tileW / 2) / stripW * n)), tile = CALayer.layer();
          tile.setFrame(NSMakeRect(k * tileW, 0, tileW, R.strip));
          tile.setContentsGravity("resizeAspectFill");
          tile.setMasksToBounds(true);
          if (!(i in thumbs)) thumbs[i] = thumbnail(folder + "/" + frames[i].file, tileW * 2, R.strip * 2);
          if (thumbs[i]) tile.setContents(thumbs[i]);
          strip.layer().addSublayer(tile);
        }
        const cuts = CALayer.layer();
        cuts.setFrame(NSMakeRect(0, 0, stripW, R.strip));
        strip.layer().addSublayer(cuts);
        let over, handles = true;
        try {
          over = trimViewClass().alloc().initWithFrame(NSMakeRect(0, 0, trimW, TH));
        } catch (e) {
          handles = false;
          note("Trim handles unavailable: " + String(e && e.message || e));
          over = NSView.alloc().initWithFrame(NSMakeRect(0, 0, trimW, TH));
        }
        over.setWantsLayer(true);
        put(over, trimX, L.stripTop - R.overhang, trimW, TH);
        over.setToolTip("Drag the yellow handles to trim (I and O set the start and end here)");
        const yellow = NSColor.systemYellowColor(), layer = () => {
          const l = CALayer.layer();
          over.layer().addSublayer(l);
          return l;
        };
        const top = layer(), bottom = layer(), leftHandle = layer(), rightHandle = layer();
        for (const l of [top, bottom, leftHandle, rightHandle]) l.setBackgroundColor(cg(yellow));
        for (const [l, corners] of [[leftHandle, 1 | 4], [rightHandle, 2 | 8]]) {
          l.setCornerRadius(6);
          try {
            l.setMaskedCorners(corners);
          } catch (_) {
          }
        }
        const grips = [leftHandle, rightHandle].map((h) => [-2.5, 1].map((dx) => {
          const g = CALayer.layer();
          g.setBackgroundColor(cg(NSColor.blackColor().colorWithAlphaComponent(0.55)));
          g.setCornerRadius(0.75);
          g.setFrame(NSMakeRect(P / 2 + dx, TH * 0.3, 1.5, TH * 0.4));
          h.addSublayer(g);
          return g;
        }));
        const ticks = layer();
        ticks.setFrame(NSMakeRect(0, 0, trimW, TH));
        const head = layer();
        head.setBackgroundColor(cg(NSColor.whiteColor()));
        head.setCornerRadius(1.5);
        head.setShadowColor(cg(NSColor.blackColor()));
        head.setShadowOpacity(0.5);
        head.setShadowRadius(1.5);
        head.setShadowOffset(NSMakeSize(0, 0));
        const bounds = () => {
          const end = edit.end === null ? n - 1 : edit.end;
          return { left: P + edit.start * unit, right: P + (end + 1) * unit };
        };
        let drawnEdit = null;
        function drawStrip() {
          CATransaction.begin();
          CATransaction.setDisableActions(true);
          head.setFrame(NSMakeRect(P + Math.round((at + 0.5) * unit) - 1.5, 0, 3, TH));
          CATransaction.commit();
          if (edit === drawnEdit) return;
          drawnEdit = edit;
          cuts.setSublayers(null);
          for (const run of review.runs(frames, edit)) {
            if (run.kind === "kept") continue;
            const part = CALayer.layer(), w = Math.max((run.to - run.from + 1) * unit, run.kind === "out" ? 3 : 0);
            part.setFrame(NSMakeRect(run.from * unit, 0, w, R.strip));
            part.setBackgroundColor(cg(run.kind === "out" ? NSColor.systemRedColor().colorWithAlphaComponent(0.6) : NSColor.windowBackgroundColor().colorWithAlphaComponent(0.7)));
            cuts.addSublayer(part);
          }
          ticks.setSublayers(null);
          edit.leftOut.forEach((file) => {
            const i = frames.findIndex((f) => f.file === file);
            if (i < 0) return;
            for (const y2 of [0, R.strip + R.overhang + 1]) {
              const t = CALayer.layer();
              t.setFrame(NSMakeRect(P + Math.round((i + 0.5) * unit) - 1.5, y2, 3, R.overhang - 1));
              t.setCornerRadius(1);
              t.setBackgroundColor(cg(NSColor.systemRedColor()));
              ticks.addSublayer(t);
            }
          });
          const { left, right: right2 } = bounds();
          CATransaction.begin();
          CATransaction.setDisableActions(true);
          top.setFrame(NSMakeRect(left, R.overhang + R.strip, right2 - left, R.overhang));
          bottom.setFrame(NSMakeRect(left, 0, right2 - left, R.overhang));
          leftHandle.setFrame(NSMakeRect(left - P, 0, P, TH));
          rightHandle.setFrame(NSMakeRect(right2, 0, P, TH));
          CATransaction.commit();
          try {
            over.window() && over.window().invalidateCursorRectsForView(over);
          } catch (_) {
          }
        }
        let dragging = null;
        const pointX = (e) => Number(over.convertPoint_fromView(e.locationInWindow(), null).x);
        const pointer = (x) => {
          if (dragging === "scrub") {
            show(stripIndex(x, geometry));
            return;
          }
          x += grabOffset;
          const next = dragTrim(edit, dragging, fine ? fineX(x, { ...fine, unit }) : x, geometry);
          edit = next.edit;
          show(next.at);
        };
        let fine = null, downT = 0, downX = 0, moved = false, grabOffset = 0;
        const setFine = (on, x) => {
          if (on && !fine) {
            const { left, right: right2 } = bounds();
            fine = { anchorX: x, anchorEdge: dragging === "start" ? left : right2 };
          }
          if (!on) fine = null;
          for (const h of [leftHandle, rightHandle]) h.setBackgroundColor(cg(fine ? NSColor.systemOrangeColor() : yellow));
        };
        const mouse = {
          down: (e) => {
            const x = pointX(e), end = edit.end === null ? n - 1 : edit.end;
            dragging = n > 1 ? stripHit(x, { ...geometry, start: edit.start, end }) : "scrub";
            grabOffset = dragging === "scrub" ? 0 : (dragging === "start" ? bounds().left : bounds().right) - x;
            downT = Number(e.timestamp());
            downX = x;
            moved = false;
            if (dragging === "scrub") pointer(x);
          },
          drag: (e) => {
            if (!dragging) return;
            const x = pointX(e), t = Number(e.timestamp());
            if (dragging !== "scrub") {
              const option = (Number(e.modifierFlags()) & 1 << 19) !== 0;
              if (!fine && (option || !moved && t - downT >= FINE.hold)) setFine(true, (moved ? x : downX) + grabOffset);
              if (Math.abs(x - downX) >= 1) moved = true;
            }
            pointer(x);
          },
          up: () => {
            dragging = null;
            grabOffset = 0;
            setFine(false);
          },
          cursors: () => {
            const { left, right: right2 } = bounds(), c = NSCursor.resizeLeftRightCursor();
            over.addCursorRect_cursor(NSMakeRect(left - P, 0, P + R.grab, TH), c);
            over.addCursorRect_cursor(NSMakeRect(right2 - R.grab, 0, P + R.grab, TH), c);
          }
        };
        const button = (title, x, top2, w, key, action, { icon = null, tip = null, label = true } = {}) => {
          const b = NSButton.alloc().initWithFrame(NSMakeRect(0, 0, w, R.button.h));
          b.setBezelStyle(1);
          b.setTitle(label || !icon ? title : "");
          try {
            b.setRefusesFirstResponder(true);
          } catch (_) {
          }
          if (icon) {
            b.setImage(icon);
            b.setImagePosition(label ? 2 : 1);
          }
          if (key) b.setKeyEquivalent(key);
          if (tip) b.setToolTip(tip);
          b.setCOSJSTargetFunction(action);
          return put(b, x, top2, w, R.button.h);
        };
        const glyph = (name2, description) => symbol(name2, description, { size: 12, weight: 0.3 });
        const right = W - M, bw = R.button.w, sw = R.step.w, gap = R.between;
        const show = (i) => {
          stop();
          at = clampTo(i, 0, n - 1);
          update();
        };
        let timer = null, playButton = null;
        const playing = () => timer !== null;
        function setPlayIcon() {
          if (!playButton) return;
          try {
            playButton.setImage(glyph(playing() ? "pause.fill" : "play.fill", playing() ? "Pause" : "Play"));
            playButton.setToolTip((playing() ? "Pause" : "Play the video") + " (Space)");
          } catch (_) {
          }
        }
        function stop() {
          if (timer) {
            try {
              timer.invalidate();
            } catch (_) {
            }
            timer = null;
          }
          reviewTick = null;
          setPlayIcon();
        }
        function play() {
          const from = review.playFrom(frames, edit, at);
          if (from === null) return;
          at = from;
          update();
          const startedAt = Date.now();
          let shownSteps = 0;
          reviewTick = () => {
            const due = Math.floor((Date.now() - startedAt) / 1e3 / review.PLAY_INTERVAL);
            if (due <= shownSteps) return;
            const step = review.playAdvance(frames, edit, at, due - shownSteps);
            shownSteps = due;
            if (step.at !== at) {
              at = step.at;
              update();
            }
            if (step.ended) stop();
          };
          try {
            timer = NSTimer.timerWithTimeInterval_target_selector_userInfo_repeats(review.PLAY_INTERVAL / 2, tickTarget(), NSSelectorFromString("tick:"), null, true);
            NSRunLoop.currentRunLoop().addTimer_forMode(timer, NSRunLoopCommonModes);
          } catch (e) {
            timer = null;
            reviewTick = null;
            note("Playback unavailable: " + String(e && e.message || e));
          }
          setPlayIcon();
        }
        if (!handles && n > 1) {
          const slider = NSSlider.alloc().initWithFrame(NSMakeRect(0, 0, trimW, TH));
          slider.setMinValue(0);
          slider.setMaxValue(n - 1);
          slider.setContinuous(true);
          slider.setRefusesFirstResponder(true);
          slider.setAlphaValue(0.011);
          put(slider, trimX, L.stripTop - R.overhang, trimW, TH);
          slider.setCOSJSTargetFunction(() => {
            const i = Math.round(Number(slider.doubleValue()));
            if (i !== at) show(i);
          });
        }
        button("Previous", M, L.rowTop, sw, String.fromCharCode(63234), () => show(at - 1), { icon: glyph("chevron.left", "Previous snapshot"), label: false, tip: "Previous snapshot (\u2190)" });
        playButton = button("Play", M + sw + 4, L.rowTop, sw, " ", () => playing() ? stop() : play(), { icon: glyph("play.fill", "Play"), label: false, tip: "Play the video (Space)" });
        button("Next", M + (sw + 4) * 2, L.rowTop, sw, String.fromCharCode(63235), () => show(at + 1), { icon: glyph("chevron.right", "Next snapshot"), label: false, tip: "Next snapshot (\u2192)" });
        const leaveButton = button("Leave Out", right - bw, L.rowTop, bw, "\b", () => {
          stop();
          const kind = review.kindOf(frames, edit, at);
          if (kind === "trimmed") edit = at < edit.start ? review.startAt(edit, at) : review.endAt(edit, at, n);
          else edit = review.toggle(edit, frames[at].file);
          update();
        }, { icon: glyph("eye.slash", "Leave out"), tip: "Leave this snapshot out of the video, or put it back (\u232B)" });
        for (const [key, set] of [["i", () => review.startAt(edit, at)], ["o", () => review.endAt(edit, at, n)]]) {
          const b = button(key, 0, 0, 1, key, () => {
            stop();
            edit = set();
            update();
          });
          try {
            b.setTransparent(true);
          } catch (_) {
          }
        }
        const line = NSBox.alloc().initWithFrame(NSMakeRect(0, 0, W, 1));
        line.setBoxType(2);
        put(line, 0, L.dividerTop, W, 1);
        const F = R.footer;
        const create = button("Create Video", right - F.create, L.footTop, F.create, "\r", () => NSApp.stopModalWithCode(1e3));
        button("Cancel", right - F.create - gap - F.w, L.footTop, F.w, "\x1B", () => NSApp.stopModalWithCode(1001));
        const reset = button("Reset", right - F.create - gap * 2 - F.w * 2, L.footTop, F.w, null, () => {
          edit = review.normalEdit(null, frames);
          update();
        }, { tip: "Keep every snapshot" });
        const total = put(text("", { size: 13 }), M, L.footTop + 5, innerW - F.create - F.w * 2 - gap * 2 - 24, 17);
        let shown = -1;
        function update() {
          const kind = review.kindOf(frames, edit, at);
          if (shown !== at) {
            shown = at;
            image.setImage(loadImage(folder + "/" + frames[at].file));
          }
          image.setAlphaValue(kind === "kept" ? 1 : 0.4);
          const time = review.clock(frames[at] && frames[at].capturedAt);
          fit(where, at + 1 + " of " + n + (time ? " \xB7 " + time : ""), 0, L.image - 12 - 22, true);
          badge.v.setHidden(kind === "kept");
          if (kind !== "kept") {
            try {
              badge.v.layer().setBackgroundColor(cg(kind === "out" ? NSColor.systemRedColor() : NSColor.darkGrayColor()));
            } catch (_) {
            }
            fit(badge, kind === "out" ? "Left out" : "Trimmed", 12, 12);
          }
          leaveButton.setTitle(kind === "kept" ? "Leave Out" : "Put Back");
          try {
            leaveButton.setImage(glyph(kind === "kept" ? "eye.slash" : "eye", kind === "kept" ? "Leave out" : "Put back"));
          } catch (_) {
          }
          const sum = review.summary(frames, edit);
          total.setStringValue(sum.text);
          create.setEnabled(sum.kept > 0);
          reset.setEnabled(review.isEdited(edit));
          drawStrip();
        }
        update();
        trimMouse = mouse;
        const window = NSWindow.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0, 0, W, H), 1 | 1 << 15, 2, false);
        window.setTitle("Review Time-lapse");
        window.setContentView(view);
        window.setReleasedWhenClosed(false);
        try {
          window.setTitlebarAppearsTransparent(true);
          window.setTitleVisibility(1);
          for (const kind of [0, 1, 2]) {
            const b = window.standardWindowButton(kind);
            if (b) b.setHidden(true);
          }
        } catch (_) {
        }
        return { window, view, read: () => review.stored(edit, frames), show, play, stop, playing };
      }
      function reviewWindow(options) {
        const { window, read, stop } = buildReview(options);
        window.center();
        try {
          const code = Number(NSApp.runModalForWindow(window));
          return code === 1e3 ? read() : null;
        } finally {
          stop();
          window.orderOut(null);
          window.close();
        }
      }
      var PILL = { top: 8, height: 36, radius: 18, symbol: 12 };
      var INDICATOR = { gap: 8, light: 36, inset: 4, button: { w: 32, h: 28 }, divider: { w: 2, h: 16 }, textGap: 5, textRight: 13, fieldPad: 2, dot: 8, icon: 14, ink: 0.7, kern: 1, font: 13, weight: 0.23 };
      var LIGHT = { period: 1.6, halo: { from: 1, to: 3, fade: { values: [0.5, 0.4, 0], keyTimes: [0, 0.45, 1] } }, beat: { values: [1, 1.15, 1, 1], keyTimes: [0, 0.15, 0.4, 1] } };
      var PILL_TOP = PILL.top;
      var PILL_HEIGHT = PILL.height;
      var ROW_BOTTOM = 52;
      var LEFT_RESERVED = 90;
      var RIGHT_RESERVED = 8;
      var GAP_PADDING = 12;
      var RESCAN_MS = 1e4;
      function placePill({ items, width, full, compact = indicatorWidth("compact", 0), dot = INDICATOR.light, left = LEFT_RESERVED, right = RIGHT_RESERVED, pad = GAP_PADDING, prefer = null }) {
        const spans = items.filter((i) => i.w > 0 && i.x + i.w > left && i.x < width - right).map((i) => [i.x, i.x + i.w]).sort((a, b) => a[0] - b[0]);
        const gaps = [];
        let cursor = left;
        for (const [from, to] of spans) {
          if (from > cursor) gaps.push([cursor, from]);
          cursor = Math.max(cursor, to);
        }
        if (width - right > cursor) gaps.push([cursor, width - right]);
        const clear = (x, size) => gaps.some((g) => x - pad >= g[0] && x + size + pad <= g[1]);
        for (const [mode, size] of [["full", full], ["compact", compact], ["dot", dot]]) {
          const centred = Math.round((width - size) / 2);
          const x = prefer && Number.isFinite(prefer.x) ? Math.round(prefer.x) : centred;
          if (clear(x, size)) return { mode, x };
          const target = x + size / 2, distance = (g) => target < g[0] ? g[0] - target : target > g[1] ? target - g[1] : 0;
          const fitting = gaps.filter((g) => g[1] - g[0] >= size + 2 * pad).sort((a, b) => distance(a) - distance(b));
          if (fitting.length) {
            const g = fitting[0];
            return { mode, x: Math.min(Math.max(Math.round(target - size / 2), g[0] + pad), g[1] - pad - size) };
          }
        }
        return { mode: "hidden" };
      }
      function frameLabel(count) {
        return count === 1 ? "1 frame" : count + " frames";
      }
      function countText(status) {
        return String(status.count) + "f";
      }
      var TOOLTIP = { height: 25, shadows: [{ opacity: 0.2, radius: 0.5, y: 0 }, { opacity: 0.22, radius: 15, y: -5 }], room: 40, pad: 11, gap: 5, below: 4, font: 11, margin: 8, delay: 600, quick: 400 };
      function videoLength(count, fps = 10, hold = 2) {
        const seconds = count > 0 ? count / fps + hold : 0;
        if (seconds < 10) return Math.round(seconds * 10) / 10 + " s";
        if (seconds < 60) return Math.floor(seconds) + " s";
        const whole = Math.floor(seconds);
        return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
      }
      function tooltipText(target, status) {
        const paused = status.state === "paused";
        if (target === "toggle") return { title: paused ? "Resume Recording" : "Pause Recording", detail: "" };
        if (target === "stop") return { title: "Finish & Create Video", detail: "" };
        if (target === "count") return { title: frameLabel(status.count), detail: videoLength(status.count, status.fps || 10, status.holdSeconds ?? 2) + " of video" };
        return null;
      }
      function tooltipLayout({ titleWidth, detailWidth, centre, windowWidth }) {
        const t = TOOLTIP, title = Math.ceil(titleWidth), detail = Math.ceil(detailWidth);
        const width = t.pad * 2 + title + (detail ? t.gap + detail : 0);
        const x = Math.round(Math.max(t.margin, Math.min(windowWidth - t.margin - width, centre - width / 2)));
        return { x, width, title: { x: t.pad, w: title }, detail: detail ? { x: t.pad + title + t.gap, w: detail } : null };
      }
      function menuModel(status) {
        const paused = status.state === "paused";
        return [
          { title: (status.name || "Artboard") + " \xB7 " + frameLabel(status.count || 0) + (paused ? " \xB7 paused" : ""), enabled: false },
          { separator: true },
          { title: paused ? "Resume Recording" : "Pause Recording", action: "toggle" },
          { title: "Finish & Create Video", action: "finish" },
          { separator: true },
          { title: "Show Recording Folder", action: "folder" },
          { title: "Move Recording\u2026", action: "move" },
          { separator: true },
          { title: "Trash Recording\u2026", action: "trash" }
        ];
      }
      function toolbarItems(window, ignore) {
        const items = [], frame = window.frame(), originX = Number(frame.origin.x), top = Number(frame.origin.y) + Number(frame.size.height);
        let visited = 0;
        function walk(element, depth) {
          if (++visited > 800) return;
          let rect;
          try {
            rect = element.accessibilityFrame();
          } catch (_) {
            return;
          }
          const x = Number(rect.origin.x) - originX, y = top - (Number(rect.origin.y) + Number(rect.size.height)), w = Number(rect.size.width), h = Number(rect.size.height);
          if (depth > 0 && (y >= ROW_BOTTOM || y + h <= 0)) return;
          if (depth > 0 && w > 0 && w < 700 && h >= 12 && y + h <= ROW_BOTTOM + 4 && !(ignore && x >= ignore.x - 2 && x + w <= ignore.x + ignore.w + 2)) items.push({ x, w });
          if (depth > 10) return;
          let children;
          try {
            children = element.accessibilityChildren();
          } catch (_) {
            return;
          }
          if (!children) return;
          for (let i = 0; i < children.count(); i++) walk(children.objectAtIndex(i), depth + 1);
        }
        walk(window.contentView(), 0);
        return items;
      }
      function capsuleWidth(mode, textWidth) {
        const i = INDICATOR, controls = i.inset + i.button.w + i.divider.w + i.button.w;
        return mode === "full" ? controls + i.divider.w + i.textGap + Math.ceil(textWidth) + i.textRight : controls + i.inset;
      }
      function indicatorWidth(mode, textWidth) {
        return mode === "dot" ? INDICATOR.light : INDICATOR.light + INDICATOR.gap + capsuleWidth(mode, textWidth);
      }
      function indicatorLayout({ mode, textWidth }) {
        const i = INDICATOR, b = i.button, d = i.divider, h = PILL_HEIGHT;
        if (mode === "dot") return { width: i.light, capsule: null, toggle: null, stop: null, dividers: [], text: null };
        const w = capsuleWidth(mode, textWidth), dy = (h - d.h) / 2, by = (h - b.h) / 2;
        const toggle = { x: i.inset, y: by }, first = { x: i.inset + b.w, y: dy }, stop = { x: first.x + d.w, y: by }, full = mode === "full";
        return {
          width: i.light + i.gap + w,
          capsule: { x: i.light + i.gap, w },
          toggle,
          stop,
          dividers: full ? [first, { x: stop.x + b.w, y: dy }] : [first],
          text: full ? { right: w - i.textRight, w: Math.ceil(textWidth) } : null
        };
      }
      function pillContainer({ width = INDICATOR.light, height = PILL_HEIGHT, radius = PILL.radius } = {}) {
        const rect = NSMakeRect(0, 0, width, height), Glass = NSClassFromString("NSGlassEffectView");
        if (Glass) {
          const glass = Glass.alloc().initWithFrame(rect), content = NSView.alloc().initWithFrame(rect);
          glass.setCornerRadius(radius);
          glass.setContentView(content);
          return { view: glass, content, glass: true };
        }
        const box = NSBox.alloc().initWithFrame(rect);
        box.setBoxType(4);
        box.setTitlePosition(0);
        box.setBorderWidth(1);
        box.setCornerRadius(radius);
        box.setBorderColor(NSColor.separatorColor());
        box.setFillColor(NSColor.controlBackgroundColor());
        box.setContentViewMargins(NSMakeSize(0, 0));
        return { view: box, content: box.contentView(), glass: false };
      }
      function layerView(w, h) {
        const view = NSView.alloc().initWithFrame(NSMakeRect(0, 0, w, h));
        view.setWantsLayer(true);
        return view;
      }
      function recordingLight() {
        const i = INDICATOR, box = i.light, view = layerView(box, box);
        view.layer().setMasksToBounds(false);
        const dot = () => {
          const layer = CALayer.layer();
          layer.setFrame(NSMakeRect((box - i.dot) / 2, (box - i.dot) / 2, i.dot, i.dot));
          layer.setCornerRadius(i.dot / 2);
          return layer;
        };
        const halo = dot(), core = dot();
        halo.setOpacity(0);
        const hover = CALayer.layer(), hs = i.button.h;
        hover.setFrame(NSMakeRect((box - hs) / 2, (box - hs) / 2, hs, hs));
        hover.setCornerRadius(hs / 2);
        hover.setHidden(true);
        const pause = CALayer.layer(), bars = [0, 5].map((x) => {
          const bar = CALayer.layer();
          bar.setFrame(NSMakeRect(x, 0, 3, 10));
          bar.setCornerRadius(1);
          pause.addSublayer(bar);
          return bar;
        });
        pause.setFrame(NSMakeRect((box - 8) / 2, (box - 10) / 2, 8, 10));
        for (const layer of [hover, halo, core, pause]) view.layer().addSublayer(layer);
        return { view, hover, halo, core, pause, bars };
      }
      function pillGlyph(state, layout) {
        if (state !== "paused") return "red-dot";
        return layout.toggle ? "grey-dot" : "pause-bars";
      }
      function rgb(r, g, b, a = 1) {
        return NSColor.colorWithSRGBRed_green_blue_alpha(r / 255, g / 255, b / 255, a);
      }
      function lightRed(dark) {
        return dark ? [255, 66, 69] : [255, 56, 60];
      }
      function pausedGrey(dark) {
        return dark ? { white: 1, alpha: 0.4 } : { white: 0, alpha: 0.3 };
      }
      function dividerTones(dark) {
        return dark ? [{ white: 0, alpha: 0.35 }, { white: 1, alpha: 0.08 }] : [{ white: 0, alpha: 0.1 }, { white: 1, alpha: 0.5 }];
      }
      function inkTone(dark) {
        return { white: dark ? 1 : 0, alpha: INDICATOR.ink };
      }
      function grey(t) {
        return NSColor.colorWithWhite_alpha(t.white, t.alpha);
      }
      function isDark(view) {
        try {
          return String(view.effectiveAppearance().bestMatchFromAppearancesWithNames(["NSAppearanceNameAqua", "NSAppearanceNameDarkAqua"])) === "NSAppearanceNameDarkAqua";
        } catch (_) {
          return false;
        }
      }
      function setLightColors(light, paused, dark) {
        const [r, g, b] = lightRed(dark), greyColor = grey(pausedGrey(dark)).CGColor();
        light.core.setBackgroundColor(paused ? greyColor : rgb(r, g, b).CGColor());
        light.halo.setBackgroundColor(rgb(r, g, b).CGColor());
        for (const bar of light.bars) bar.setBackgroundColor(greyColor);
      }
      function etchedDivider() {
        const view = layerView(INDICATOR.divider.w, INDICATOR.divider.h), lines = [0, 1].map((x) => {
          const line = CALayer.layer();
          line.setFrame(NSMakeRect(x, 0, 1, INDICATOR.divider.h));
          view.layer().addSublayer(line);
          return line;
        });
        return { view, lines };
      }
      function setDividerColors(divider, dark) {
        dividerTones(dark).forEach((tone, index) => divider.lines[index].setBackgroundColor(grey(tone).CGColor()));
      }
      var HOVER = { alpha: 0.047 };
      function hoverFill(dark) {
        return { white: dark ? 1 : 0, alpha: HOVER.alpha };
      }
      var hoverTracker = null;
      var hoverTargets = {};
      var resizeTargets = {};
      var hoverKeys = 0;
      function tracker() {
        if (hoverTracker) return hoverTracker;
        const d = MOClassDescription.allocateDescriptionForClassWithName_superclass("ATLPillHover" + Date.now() + Math.floor(Math.random() * 1e6), NSObject);
        const target = (event) => {
          try {
            return hoverTargets[String(event.trackingArea().userInfo().objectForKey("key"))];
          } catch (_) {
            return null;
          }
        };
        d.addInstanceMethodWithSelector_function(NSSelectorFromString("mouseEntered:"), function(event) {
          const t = target(event);
          if (t) t(true);
        });
        d.addInstanceMethodWithSelector_function(NSSelectorFromString("mouseExited:"), function(event) {
          const t = target(event);
          if (t) t(false);
        });
        d.addInstanceMethodWithSelector_function(NSSelectorFromString("atlWindowDidResize:"), function(note2) {
          for (const f of Object.values(resizeTargets)) try {
            f(note2.object());
          } catch (_) {
          }
        });
        hoverTracker = d.registerClass().new();
        return hoverTracker;
      }
      function trackHover(view, onHover) {
        try {
          const key = "b" + ++hoverKeys;
          hoverTargets[key] = onHover;
          view.addTrackingArea(NSTrackingArea.alloc().initWithRect_options_owner_userInfo(NSMakeRect(0, 0, 0, 0), 1 | 64 | 512, tracker(), { key }));
          return key;
        } catch (_) {
          return null;
        }
      }
      function controlButton() {
        const { w, h } = INDICATOR.button, button = NSButton.alloc().initWithFrame(NSMakeRect(0, 0, w, h));
        button.setTitle("");
        button.setImagePosition(1);
        try {
          button.setBordered(false);
          button.setWantsLayer(true);
          const hover = CALayer.layer();
          hover.setFrame(NSMakeRect(0, 0, w, h));
          hover.setCornerRadius(h / 2);
          hover.setHidden(true);
          button.layer().insertSublayer_atIndex(hover, 0);
          return { button, hover, key: null, show(inside) {
            hover.setHidden(!inside || button.isHidden());
          } };
        } catch (_) {
          button.setBezelStyle(11);
          return { button, hover: null, key: null, show() {
          } };
        }
      }
      function setButtonColors(control, dark) {
        try {
          control.button.setContentTintColor(grey(inkTone(dark)));
        } catch (_) {
        }
        setHoverColor(control, dark);
      }
      function setHoverColor(control, dark) {
        if (!control.hover) return;
        const c = hoverFill(dark);
        control.hover.setBackgroundColor(NSColor.colorWithWhite_alpha(c.white, c.alpha).CGColor());
      }
      function releaseHover(control) {
        const key = control && (control.key || control);
        if (typeof key === "string") delete hoverTargets[key];
      }
      function symbol(name, description, { size = PILL.symbol, weight = 0.23 } = {}) {
        try {
          const image = NSImage.imageWithSystemSymbolName_accessibilityDescription(name, description);
          const config = NSImageSymbolConfiguration.configurationWithPointSize_weight(size, weight);
          return image.imageWithSymbolConfiguration(config) || image;
        } catch (_) {
          return null;
        }
      }
      var PILL_ICONS = {
        play: '<path d="M5.36049333,1.54839333 C4.47198,1.00696 3.33333333,1.6465 3.33333333,2.68698 L3.33333333,13.3130667 C3.33333333,14.3536 4.47198667,14.9931333 5.36049333,14.4516667 L14.0793333,9.1386 C14.932,8.619 14.932,7.38106667 14.0793333,6.86146667 L5.36049333,1.54839333 Z"/>',
        pause: '<g transform="translate(2.6667 2)"><path d="M0,1.33333333 C0,0.596953333 0.596953333,0 1.33333333,0 L2.66666667,0 C3.40304667,0 4,0.596953333 4,1.33333333 L4,10.6666667 C4,11.4030667 3.40304667,12 2.66666667,12 L1.33333333,12 C0.596953333,12 0,11.4030667 0,10.6666667 L0,1.33333333 Z"/><path d="M6.66666667,1.33333333 C6.66666667,0.596953333 7.2636,0 8,0 L9.33333333,0 C10.0697333,0 10.6666667,0.596953333 10.6666667,1.33333333 L10.6666667,10.6666667 C10.6666667,11.4030667 10.0697333,12 9.33333333,12 L8,12 C7.2636,12 6.66666667,11.4030667 6.66666667,10.6666667 L6.66666667,1.33333333 Z"/></g>',
        stop: '<path d="M3.71207333,1.99999832 C3.54382,1.99999832 3.37995333,1.99999832 3.24118667,2.0113 C3.08878667,2.02375333 2.90896667,2.05312667 2.72801333,2.14532667 C2.47713333,2.27316 2.27316,2.47713333 2.14532667,2.72801333 C2.05312667,2.90896667 2.02375333,3.08878667 2.0113,3.24118667 C1.99999832,3.37995333 1.99999832,3.54381333 1.99999832,3.71206 L1.99999832,12.2879333 C1.99999832,12.4562 1.99999832,12.6200667 2.0113,12.7588 C2.02375333,12.9112 2.05312667,13.0910667 2.14532667,13.272 C2.27316,13.5228667 2.47713333,13.7268667 2.72801333,13.8546667 C2.90896667,13.9468667 3.08878667,13.9762667 3.24118667,13.9887333 C3.37993333,13.9999983 3.54376,13.9999983 3.71198,13.9999983 L12.2879333,13.9999983 C12.4562,13.9999983 12.6200667,13.9999983 12.7588,13.9887333 C12.9112,13.9762667 13.0910667,13.9468667 13.272,13.8546667 C13.5228667,13.7268667 13.7268667,13.5228667 13.8546667,13.272 C13.9468667,13.0910667 13.9762667,12.9112 13.9887333,12.7588 C13.9999983,12.6200667 13.9999983,12.4562667 13.9999983,12.288 L13.9999983,3.71206 C13.9999983,3.54383333 13.9999983,3.37993333 13.9887333,3.24118667 C13.9762667,3.08878667 13.9468667,2.90896667 13.8546667,2.72801333 C13.7268667,2.47713333 13.5228667,2.27316 13.272,2.14532667 C13.0910667,2.05312667 12.9112,2.02375333 12.7588,2.0113 C12.6200667,1.99999832 12.4562,1.99999832 12.2879333,1.99999832 L3.71207333,1.99999832 Z"/>'
      };
      function pillIconSVG(name) {
        const body = PILL_ICONS[name];
        if (!body) return null;
        return '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><g fill="black">' + body + "</g></svg>";
      }
      function pillIcon(name, description, fallback) {
        try {
          const data = NSString.stringWithString(pillIconSVG(name)).dataUsingEncoding(4), image = NSImage.alloc().initWithData(data);
          if (image) {
            image.setSize(NSMakeSize(INDICATOR.icon, INDICATOR.icon));
            image.setTemplate(true);
            image.setAccessibilityDescription(description);
            return image;
          }
        } catch (_) {
        }
        return symbol(fallback, description);
      }
      function confirmFinish(status) {
        const alert = NSAlert.alloc().init();
        alert.setMessageText("Finish this time-lapse?");
        alert.setInformativeText("Recording \u201C" + (status.name || "Artboard") + "\u201D stops and the video is made from its " + frameLabel(status.count || 0) + ". You can\u2019t add to this recording afterwards.");
        alert.addButtonWithTitle("Finish & Create Video");
        alert.addButtonWithTitle("Cancel");
        return Number(alert.runModal()) === 1e3;
      }
      function confirmTrash(status) {
        const alert = NSAlert.alloc().init();
        alert.setMessageText("Move this recording to the Trash?");
        alert.setInformativeText("\u201C" + (status.name || "Artboard") + "\u201D and its " + frameLabel(status.count || 0) + " go to the Trash, in the folder \u201C" + (status.folder || "Frames") + "\u201D. No video is made.");
        alert.addButtonWithTitle("Move to Trash");
        alert.addButtonWithTitle("Cancel");
        try {
          alert.buttons().firstObject().setHasDestructiveAction(true);
        } catch (_) {
        }
        return Number(alert.runModal()) === 1e3;
      }
      function missingRecording({ name, allowNew = true }) {
        const alert = NSAlert.alloc().init();
        alert.setMessageText("Can\u2019t find this document\u2019s recording");
        alert.setInformativeText("The folder \u201C" + name + "\u201D was moved or deleted. If you moved it, find it to carry on where you left off." + (allowNew ? " Or start a new recording; the old one stays wherever it is now." : ""));
        alert.addButtonWithTitle("Find Folder\u2026");
        if (allowNew) alert.addButtonWithTitle("Start New Recording");
        alert.addButtonWithTitle("Cancel");
        const answer = Number(alert.runModal());
        return answer === 1e3 ? "find" : allowNew && answer === 1001 ? "new" : null;
      }
      var BANNER = {
        height: 33,
        radius: 16,
        lead: 13,
        gap: 8,
        icon: 17,
        symbol: 15,
        bottom: 12,
        margin: 16,
        minLabel: 80,
        font: 12,
        showMs: 1e4,
        // Countdown ring on the close button: an arc just outside the icon's circle, in the icon's grey, that
        // fills clockwise from 12 o'clock until the banner closes, like Sketch's.
        ring: { box: 21, radius: 8.2, width: 1.5 }
      };
      function bannerLayout({ labelWidth, labelHeight, areaX = 0, areaWidth }) {
        const chrome = BANNER.lead * 2 + (BANNER.gap + BANNER.icon) * 2, room = areaWidth - BANNER.margin * 2 - chrome;
        if (room < BANNER.minLabel) return null;
        const w = Math.min(Math.ceil(labelWidth), room), width = chrome + w, reveal = BANNER.lead + w + BANNER.gap, y = (BANNER.height - BANNER.icon) / 2;
        return {
          x: Math.round(areaX + (areaWidth - width) / 2),
          y: BANNER.bottom,
          width,
          label: { x: BANNER.lead, y: Math.round((BANNER.height - labelHeight) / 2), w, h: labelHeight },
          reveal: { x: reveal, y },
          close: { x: reveal + BANNER.icon + BANNER.gap, y }
        };
      }
      function canvasArea(window) {
        const content = window.contentView(), full = { x: 0, width: Number(content.frame().size.width) };
        try {
          let found = null, visited = 0;
          (function walk(view, depth) {
            if (found || ++visited > 800 || depth > 14) return;
            if (String(view.className()) === "MSCanvasGlassOverlayView") {
              found = view;
              return;
            }
            const subs = view.subviews();
            for (let i = 0; i < Number(subs.count()); i++) walk(subs.objectAtIndex(i), depth + 1);
          })(content, 0);
          if (!found) return full;
          const rect = found.convertRect_toView(found.bounds(), content), x = Number(rect.origin.x), width = Number(rect.size.width);
          return width > 0 && x >= 0 && x + width <= full.width + 1 ? { x, width } : full;
        } catch (_) {
          return full;
        }
      }
      function iconButton(name, description) {
        const button = NSButton.alloc().initWithFrame(NSMakeRect(0, 0, BANNER.icon, BANNER.icon));
        button.setBordered(false);
        button.setTitle("");
        button.setImagePosition(1);
        button.setImage(symbol(name, description, { size: BANNER.symbol, weight: 0 }));
        try {
          button.setContentTintColor(NSColor.secondaryLabelColor());
        } catch (_) {
        }
        button.setToolTip(description);
        button.setAccessibilityLabel(description);
        return button;
      }
      function countdownRing(seconds) {
        const { box, radius, width } = BANNER.ring, view = layerView(box, box), c = box / 2;
        const path = NSBezierPath.bezierPath();
        path.appendBezierPathWithArcWithCenter_radius_startAngle_endAngle_clockwise(NSMakePoint(c, c), radius, 90, -270, true);
        const ring = CAShapeLayer.layer();
        ring.setFrame(NSMakeRect(0, 0, box, box));
        ring.setPath(path.CGPath());
        ring.setFillColor(null);
        ring.setStrokeColor(NSColor.secondaryLabelColor().CGColor());
        ring.setLineWidth(width);
        ring.setStrokeEnd(0);
        const fill = CABasicAnimation.animationWithKeyPath("strokeEnd");
        fill.setFromValue(0);
        fill.setToValue(1);
        fill.setDuration(seconds);
        fill.setTimingFunction(CAMediaTimingFunction.functionWithName("linear"));
        fill.setFillMode("forwards");
        fill.setRemovedOnCompletion(false);
        view.layer().addSublayer(ring);
        ring.addAnimation_forKey(fill, "countdown");
        return view;
      }
      var shownBanner = null;
      function savedBanner({ window, text, onReveal, showFor = BANNER.showMs }) {
        if (!window) return null;
        if (shownBanner) shownBanner.close();
        const font = NSFont.systemFontOfSize(BANNER.font), label = NSTextField.labelWithString(String(text));
        label.setFont(font);
        label.setTextColor(NSColor.labelColor());
        label.setLineBreakMode(4);
        label.sizeToFit();
        const size = label.frame().size, area = canvasArea(window);
        const layout = bannerLayout({ labelWidth: Number(size.width), labelHeight: Number(size.height), areaX: area.x, areaWidth: area.width });
        if (!layout) return null;
        const container = pillContainer({ width: layout.width, height: BANNER.height, radius: BANNER.radius }), box = container.view, content = container.content;
        box.setIdentifier("timelapse-saved");
        box.setAutoresizingMask(1 | 4 | 32);
        const reveal = iconButton("arrow.up.right.circle", "Show in Finder"), close = iconButton("xmark.circle", "Close");
        box.setFrame(NSMakeRect(layout.x, layout.y, layout.width, BANNER.height));
        content.setFrame(NSMakeRect(0, 0, layout.width, BANNER.height));
        label.setFrame(NSMakeRect(layout.label.x, layout.label.y, layout.label.w, layout.label.h));
        reveal.setFrame(NSMakeRect(layout.reveal.x, layout.reveal.y, BANNER.icon, BANNER.icon));
        close.setFrame(NSMakeRect(layout.close.x, layout.close.y, BANNER.icon, BANNER.icon));
        let ring = null;
        try {
          ring = countdownRing(showFor / 1e3);
        } catch (_) {
          ring = null;
        }
        if (ring) {
          const off = (BANNER.ring.box - BANNER.icon) / 2;
          ring.setFrame(NSMakeRect(layout.close.x - off, layout.close.y - off, BANNER.ring.box, BANNER.ring.box));
        }
        for (const view of [label, reveal, ring, close]) if (view) content.addSubview(view);
        const fiber = asyncAPI.createFiber();
        let closed = false, timer;
        function dismiss() {
          if (closed) return;
          closed = true;
          if (timer !== void 0) timers.clearTimeout(timer);
          box.removeFromSuperview();
          if (shownBanner === handle) shownBanner = null;
          fiber.cleanup();
        }
        fiber.onCleanup(dismiss);
        reveal.setCOSJSTargetFunction(() => {
          if (closed) return;
          onReveal();
          dismiss();
        });
        close.setCOSJSTargetFunction(dismiss);
        window.contentView().addSubview_positioned_relativeTo(box, 1, null);
        timer = timers.setTimeout(dismiss, showFor);
        const handle = { close: dismiss };
        shownBanner = handle;
        return handle;
      }
      function reduceMotion() {
        try {
          return !!NSWorkspace.sharedWorkspace().accessibilityDisplayShouldReduceMotion();
        } catch (_) {
          return false;
        }
      }
      function setPulse(light, on) {
        const { halo, core } = light;
        if (!on || reduceMotion()) {
          halo.removeAnimationForKey("ripple");
          core.removeAnimationForKey("beat");
          return;
        }
        if (halo.animationForKey("ripple") && core.animationForKey("beat")) return;
        const forever = Number.MAX_VALUE, ease = (name) => CAMediaTimingFunction.functionWithName(name);
        const grow = CABasicAnimation.animationWithKeyPath("transform.scale");
        grow.setFromValue(LIGHT.halo.from);
        grow.setToValue(LIGHT.halo.to);
        grow.setDuration(LIGHT.period);
        grow.setTimingFunction(ease("easeOut"));
        const fade = CAKeyframeAnimation.animationWithKeyPath("opacity");
        fade.setValues(LIGHT.halo.fade.values);
        fade.setKeyTimes(LIGHT.halo.fade.keyTimes);
        fade.setDuration(LIGHT.period);
        const ripple = CAAnimationGroup.animation();
        ripple.setAnimations([grow, fade]);
        ripple.setDuration(LIGHT.period);
        ripple.setRepeatCount(forever);
        const beat = CAKeyframeAnimation.animationWithKeyPath("transform.scale");
        beat.setValues(LIGHT.beat.values);
        beat.setKeyTimes(LIGHT.beat.keyTimes);
        beat.setDuration(LIGHT.period);
        beat.setRepeatCount(forever);
        beat.setTimingFunctions([ease("easeOut"), ease("easeInEaseOut"), ease("linear")]);
        halo.removeAnimationForKey("ripple");
        core.removeAnimationForKey("beat");
        halo.addAnimation_forKey(ripple, "ripple");
        core.addAnimation_forKey(beat, "beat");
      }
      function countString(text, font, color) {
        const title = NSMutableAttributedString.alloc().init();
        title.replaceCharactersInRange_withString(NSMakeRange(0, 0), text);
        title.addAttribute_value_range("NSFont", font, NSMakeRange(0, text.length));
        title.addAttribute_value_range("NSKern", INDICATOR.kern, NSMakeRange(0, text.length));
        title.addAttribute_value_range("NSColor", color, NSMakeRange(0, text.length));
        return title;
      }
      function tooltipBox() {
        const h = TOOLTIP.height, r = h / 2, view = NSView.alloc().initWithFrame(NSMakeRect(0, 0, 60, h));
        view.setWantsLayer(true);
        view.layer().setMasksToBounds(false);
        const shade = NSView.alloc().initWithFrame(NSMakeRect(0, 0, 60, h));
        shade.setWantsLayer(true);
        shade.layer().setMasksToBounds(false);
        view.addSubview(shade);
        const shadows = TOOLTIP.shadows.map((sh) => {
          const l = CALayer.layer();
          l.setShadowColor(NSColor.blackColor().CGColor());
          l.setShadowOpacity(sh.opacity);
          l.setShadowOffset(NSMakeSize(0, sh.y));
          l.setShadowRadius(sh.radius);
          shade.layer().addSublayer(l);
          return l;
        });
        const mask = CAShapeLayer.layer();
        mask.setFillRule("even-odd");
        shade.layer().setMask(mask);
        const pill = pillContainer({ width: 60, height: h, radius: r });
        view.addSubview(pill.view);
        if (!pill.glass) {
          shade.setHidden(true);
        }
        const edge = NSView.alloc().initWithFrame(NSMakeRect(0, 0, 60, h));
        edge.setWantsLayer(true);
        edge.layer().setCornerRadius(r);
        view.addSubview(edge);
        return { view, content: pill.content, style(width, dark) {
          const rect = NSMakeRect(0, 0, width, h), room = TOOLTIP.room;
          for (const v of [shade, pill.view, edge]) v.setFrame(rect);
          pill.content.setFrame(rect);
          const path = NSBezierPath.bezierPathWithRoundedRect_xRadius_yRadius(rect, r, r);
          for (const l of shadows) {
            l.setFrame(rect);
            try {
              l.setShadowPath(path.CGPath());
            } catch (_) {
            }
          }
          const around = NSBezierPath.bezierPathWithRect(NSMakeRect(-room, -room, width + room * 2, h + room * 2));
          around.appendBezierPath(path);
          mask.setFrame(rect);
          try {
            mask.setPath(around.CGPath());
          } catch (_) {
            shade.layer().setMask(null);
          }
          edge.layer().setBorderWidth(dark ? 0.5 : 0);
          edge.layer().setBorderColor(NSColor.quaternaryLabelColor().CGColor());
        } };
      }
      function overlayPanel({ margin = 0, passThrough = false } = {}) {
        const panel = NSPanel.alloc().initWithContentRect_styleMask_backing_defer(NSMakeRect(0, 0, 10, 10), 128, 2, false);
        panel.setOpaque(false);
        panel.setBackgroundColor(NSColor.clearColor());
        panel.setHasShadow(false);
        panel.setReleasedWhenClosed(false);
        panel.setBecomesKeyOnlyIfNeeded(true);
        panel.setHidesOnDeactivate(false);
        try {
          panel.setAnimationBehavior(2);
        } catch (_) {
        }
        panel.setIgnoresMouseEvents(passThrough);
        const root = NSView.alloc().initWithFrame(NSMakeRect(0, 0, 10, 10));
        panel.setContentView(root);
        let parent = null, shown = false;
        return {
          panel,
          root,
          margin,
          attach(window) {
            if (parent && parent.isEqual(window)) return false;
            if (parent) parent.removeChildWindow(panel);
            parent = window;
            window.addChildWindow_ordered(panel, 1);
            return true;
          },
          // Follow the window's appearance: a panel would otherwise take the app's.
          match(window) {
            try {
              const a = window.effectiveAppearance();
              if (!panel.appearance() || String(panel.appearance().name()) !== String(a.name())) panel.setAppearance(a);
            } catch (_) {
            }
          },
          // Place the panel over a rect given in the window's content-view coordinates, plus the margin.
          place(window, rect) {
            const r = NSMakeRect(Number(rect.origin.x) - margin, Number(rect.origin.y) - margin, Number(rect.size.width) + margin * 2, Number(rect.size.height) + margin * 2);
            panel.setFrame_display(window.convertRectToScreen(window.contentView().convertRect_toView(r, null)), true);
            root.setFrame(NSMakeRect(0, 0, Number(r.size.width), Number(r.size.height)));
            if (!shown) {
              panel.setAlphaValue(1);
              panel.setIgnoresMouseEvents(passThrough);
              shown = true;
            }
          },
          hide() {
            if (shown) {
              panel.setAlphaValue(0);
              panel.setIgnoresMouseEvents(true);
              shown = false;
            }
          },
          isShown() {
            return shown;
          },
          close() {
            if (parent) parent.removeChildWindow(panel);
            parent = null;
            panel.orderOut(null);
            panel.close();
          }
        };
      }
      function rectInContent(view, window) {
        const own = view.window();
        if (!own) return null;
        const screen = own.convertRectToScreen(view.convertRect_toView(view.bounds(), null));
        return window.contentView().convertRect_fromView(window.convertRectFromScreen(screen), null);
      }
      function activityMonitor({ clock = Date.now } = {}) {
        let last = null, activeAt = clock();
        const appActive = () => {
          try {
            return !!NSApp.isActive();
          } catch (_) {
            return true;
          }
        };
        return {
          sample() {
            try {
              if (!appActive()) {
                last = null;
                return;
              }
              const p = NSEvent.mouseLocation(), key = Math.round(Number(p.x)) + "," + Math.round(Number(p.y));
              if (Number(NSEvent.pressedMouseButtons()) > 0 || last !== null && key !== last) activeAt = clock();
              last = key;
            } catch (_) {
            }
          },
          idleFor(ms) {
            return !appActive() || clock() - activeAt >= ms;
          }
        };
      }
      function recordingIndicator({ getWindow, onToggle, onFinish, onShowFolder, onTrash = () => {
      }, onMove = () => {
      }, clock = Date.now, isIdle = () => true }) {
        const holder = NSView.alloc().initWithFrame(NSMakeRect(0, 0, INDICATOR.light, PILL_HEIGHT));
        holder.setIdentifier("timelapse-indicator");
        holder.setAutoresizingMask(1 | 4 | 8);
        holder.setHidden(true);
        const shield = overlayPanel();
        shield.hide();
        function shieldButton(onHover) {
          const b = NSButton.alloc().initWithFrame(NSMakeRect(0, 0, 10, 10));
          b.setBordered(false);
          b.setTitle("");
          b.setTransparent(true);
          try {
            b.setAccessibilityElement(false);
          } catch (_) {
          }
          shield.root.addSubview(b);
          return { button: b, key: trackHover(b, onHover) };
        }
        const lightGroup = pillContainer({ width: INDICATOR.light }), capsule = pillContainer({ width: indicatorWidth("compact", 0) - INDICATOR.light - INDICATOR.gap });
        holder.addSubview(lightGroup.view);
        holder.addSubview(capsule.view);
        let mono;
        try {
          mono = NSFont.monospacedSystemFontOfSize_weight(INDICATOR.font, INDICATOR.weight);
        } catch (_) {
        }
        if (!mono) mono = NSFont.systemFontOfSize(INDICATOR.font);
        const count = NSTextField.labelWithString("");
        count.setLineBreakMode(4);
        count.setAlignment(1);
        count.setWantsLayer(true);
        const light = recordingLight();
        lightGroup.content.addSubview(light.view);
        const button = NSButton.alloc().initWithFrame(NSMakeRect(0, 0, INDICATOR.light, PILL_HEIGHT));
        button.setBordered(false);
        button.setTitle("");
        button.setTransparent(true);
        lightGroup.content.addSubview(button);
        const tip = tooltipView();
        const lightHover = { button: light.view, hover: light.hover, show(inside) {
          light.hover.setHidden(!inside || closed || holder.isHidden());
        } };
        const toggleControl = controlButton(), stopControl = controlButton(), toggleButton = toggleControl.button, stopButton = stopControl.button;
        const shields = {
          light: shieldButton((inside) => lightHover.show(inside)),
          toggle: shieldButton((inside) => {
            toggleControl.show(inside);
            tip.hover("toggle", inside);
          }),
          stop: shieldButton((inside) => {
            stopControl.show(inside);
            tip.hover("stop", inside);
          }),
          count: shieldButton((inside) => tip.hover("count", inside))
        };
        stopButton.setImage(pillIcon("stop", "Finish", "stop.fill"));
        stopButton.setAccessibilityLabel("Finish and create the video");
        const tipKeys = Object.values(shields).map((s) => s.key);
        const dividers = [etchedDivider(), etchedDivider()];
        for (const view of [toggleButton, stopButton, ...dividers.map((d) => d.view), count]) capsule.content.addSubview(view);
        let parentWindow = null, height = -1, status = null, dark = null, items = [], scannedAt = -Infinity, width = -1, key = "", fullWidth = indicatorWidth("full", 0), closed = false, textWidth = 0, placed = null;
        const views = { toggle: toggleButton, stop: stopButton, count };
        function tooltipView() {
          let box = null, title = null, detail = null, target = null, timer, lastHidden = -Infinity;
          const tipPanel = overlayPanel({ margin: TOOLTIP.margin + 16, passThrough: true });
          tipPanel.hide();
          const font = NSFont.systemFontOfSize(TOOLTIP.font);
          function label(color) {
            const field = NSTextField.labelWithString("");
            field.setFont(font);
            field.setTextColor(color);
            return field;
          }
          function hide() {
            if (timer !== void 0) {
              timers.clearTimeout(timer);
              timer = void 0;
            }
            if (tipPanel.isShown()) {
              tipPanel.hide();
              lastHidden = Date.now();
            }
          }
          function show() {
            timer = void 0;
            const view = views[target], window = parentWindow;
            if (closed || !status || !view || !window || view.isHiddenOrHasHiddenAncestor()) {
              hide();
              target = null;
              return;
            }
            const text = tooltipText(target, status);
            if (!text) return;
            if (!box) {
              box = tooltipBox();
              title = label(NSColor.labelColor());
              detail = label(NSColor.secondaryLabelColor());
              box.content.addSubview(title);
              box.content.addSubview(detail);
              tipPanel.root.addSubview(box.view);
            }
            tipPanel.attach(window);
            tipPanel.match(window);
            title.setStringValue(text.title);
            detail.setStringValue(text.detail);
            title.sizeToFit();
            detail.sizeToFit();
            const pad = INDICATOR.fieldPad, content = window.contentView(), at = rectInContent(view, window), under = rectInContent(holder, window);
            if (!at || !under) return;
            const layout = tooltipLayout({
              titleWidth: text.title ? Number(title.frame().size.width) - pad * 2 : 0,
              detailWidth: text.detail ? Number(detail.frame().size.width) - pad * 2 : 0,
              centre: Number(at.origin.x) + Number(at.size.width) / 2,
              windowWidth: Number(content.frame().size.width)
            });
            const h = TOOLTIP.height, y = Number(under.origin.y) - TOOLTIP.below - h, fh = Number(title.frame().size.height), ty = Math.round((h - fh) / 2);
            tipPanel.place(window, NSMakeRect(layout.x, y, layout.width, h));
            box.view.setFrame(NSMakeRect(tipPanel.margin, tipPanel.margin, layout.width, h));
            box.style(layout.width, isDark(holder));
            title.setFrame(NSMakeRect(layout.title.x - pad, ty, layout.title.w + pad * 2, fh));
            detail.setHidden(!layout.detail);
            if (layout.detail) detail.setFrame(NSMakeRect(layout.detail.x - pad, ty, layout.detail.w + pad * 2, fh));
          }
          return {
            // Wait a moment before the first tooltip; once one has shown, moving to the next item shows its
            // tooltip straight away, as in Sketch.
            hover(name, inside) {
              if (inside) {
                hide();
                target = name;
                timer = timers.setTimeout(show, Date.now() - lastHidden < TOOLTIP.quick ? 0 : TOOLTIP.delay);
              } else if (target === name) {
                hide();
                target = null;
              }
            },
            dismiss() {
              hide();
              target = null;
            },
            // Shows a tooltip now, without waiting for the pointer: for rendering checks.
            preview(name) {
              hide();
              target = name;
              show();
            },
            refresh() {
              if (tipPanel.isShown()) show();
            },
            close() {
              hide();
              tipPanel.close();
            }
          };
        }
        function run(action) {
          if (action === "toggle") onToggle();
          if (action === "finish") onFinish();
          if (action === "folder") onShowFolder();
          if (action === "trash") onTrash();
          if (action === "move") onMove();
        }
        const doToggle = () => {
          tip.dismiss();
          if (status && !closed) onToggle();
        }, doStop = () => {
          tip.dismiss();
          if (status && !closed) onFinish();
        };
        toggleButton.setCOSJSTargetFunction(doToggle);
        shields.toggle.button.setCOSJSTargetFunction(doToggle);
        stopButton.setCOSJSTargetFunction(doStop);
        shields.stop.button.setCOSJSTargetFunction(doStop);
        shields.light.button.setCOSJSTargetFunction(() => button.performClick(null));
        button.setCOSJSTargetFunction(() => {
          tip.dismiss();
          if (!status || closed) return;
          const menu = NSMenu.alloc().initWithTitle("Artboard Time-lapse");
          menu.setAutoenablesItems(false);
          for (const entry of menuModel(status)) {
            if (entry.separator) {
              menu.addItem(NSMenuItem.separatorItem());
              continue;
            }
            const item = NSMenuItem.alloc().initWithTitle_action_keyEquivalent(entry.title, null, "");
            item.setEnabled(!!entry.action);
            if (entry.action) {
              const action = entry.action;
              item.setCOSJSTargetFunction(() => run(action));
            }
            menu.addItem(item);
          }
          menu.popUpMenuPositioningItem_atLocation_inView(null, NSMakePoint(0, -1.5), lightGroup.view);
          try {
            const b = shields.light.button, at = b.convertPoint_fromView(b.window().mouseLocationOutsideOfEventStream(), null);
            lightHover.show(NSPointInRect(at, b.bounds()));
          } catch (_) {
          }
        });
        function colour() {
          const paused = status.state === "paused";
          setLightColors(light, paused, dark);
          for (const c of [toggleControl, stopControl]) setButtonColors(c, dark);
          setHoverColor(lightHover, dark);
          for (const d of dividers) setDividerColors(d, dark);
          const ink = inkTone(dark);
          count.setAttributedStringValue(countString(countText(status), mono, grey({ white: ink.white, alpha: 1 })));
          count.setAlphaValue(ink.alpha);
        }
        function render() {
          const paused = status.state === "paused";
          dark = isDark(holder);
          colour();
          count.sizeToFit();
          textWidth = Number(count.frame().size.width) - INDICATOR.fieldPad * 2;
          fullWidth = indicatorWidth("full", textWidth);
          setPulse(light, !paused);
          toggleButton.setImage(paused ? pillIcon("play", "Resume", "play.fill") : pillIcon("pause", "Pause", "pause.fill"));
          toggleButton.setAccessibilityLabel(paused ? "Resume recording" : "Pause recording");
          button.setAccessibilityLabel("Time-lapse " + (paused ? "paused" : "recording") + ", " + frameLabel(status.count));
          count.setAccessibilityLabel(frameLabel(status.count) + ", " + videoLength(status.count, status.fps || 10, status.holdSeconds ?? 2) + " of video");
          tip.refresh();
        }
        function place(window) {
          const bounds = window.contentView().frame(), w = Number(bounds.size.width), h = Number(bounds.size.height);
          const prefer = placed && placed.windowWidth === w ? { x: placed.x } : null;
          const spot = placePill({ items, width: w, full: fullWidth, prefer });
          if (spot.mode === "hidden") {
            holder.setHidden(true);
            shield.hide();
            tip.dismiss();
            lightHover.show(false);
            return;
          }
          placed = { x: spot.x, windowWidth: w };
          const layout = indicatorLayout({ mode: spot.mode, textWidth });
          const frame = NSMakeRect(spot.x, h - PILL_TOP - PILL_HEIGHT, layout.width, PILL_HEIGHT);
          holder.setFrame(frame);
          lightGroup.view.setFrame(NSMakeRect(0, 0, INDICATOR.light, PILL_HEIGHT));
          const bars = pillGlyph(status.state, layout) === "pause-bars";
          light.core.setHidden(bars);
          light.halo.setHidden(bars);
          light.pause.setHidden(!bars);
          capsule.view.setHidden(!layout.capsule);
          if (layout.capsule) {
            const cw = layout.capsule.w, { w: bw2, h: bh2 } = INDICATOR.button;
            capsule.view.setFrame(NSMakeRect(layout.capsule.x, 0, cw, PILL_HEIGHT));
            capsule.content.setFrame(NSMakeRect(0, 0, cw, PILL_HEIGHT));
            toggleButton.setFrame(NSMakeRect(layout.toggle.x, layout.toggle.y, bw2, bh2));
            stopButton.setFrame(NSMakeRect(layout.stop.x, layout.stop.y, bw2, bh2));
            dividers.forEach((d, index) => {
              const at = layout.dividers[index];
              d.view.setHidden(!at);
              if (at) d.view.setFrame(NSMakeRect(at.x, at.y, INDICATOR.divider.w, INDICATOR.divider.h));
            });
            count.setHidden(!layout.text);
            if (layout.text) {
              const fh = Number(count.frame().size.height), pad = INDICATOR.fieldPad;
              count.setFrame(NSMakeRect(layout.text.right - layout.text.w - pad, Math.round((PILL_HEIGHT - fh) / 2), layout.text.w + pad * 2, fh));
            }
          }
          for (const control of [toggleControl, stopControl]) if (!layout.capsule && control.hover) control.hover.setHidden(true);
          holder.setHidden(false);
          shield.place(window, frame);
          const cx = layout.capsule ? layout.capsule.x : 0, { w: bw, h: bh } = INDICATOR.button, cf = count.frame();
          shields.light.button.setFrame(NSMakeRect(0, 0, INDICATOR.light, PILL_HEIGHT));
          shields.toggle.button.setHidden(!layout.capsule);
          shields.stop.button.setHidden(!layout.capsule);
          shields.count.button.setHidden(!layout.text);
          if (layout.capsule) {
            shields.toggle.button.setFrame(NSMakeRect(cx + layout.toggle.x, layout.toggle.y, bw, bh));
            shields.stop.button.setFrame(NSMakeRect(cx + layout.stop.x, layout.stop.y, bw, bh));
          }
          if (layout.text) shields.count.button.setFrame(NSMakeRect(cx + Number(cf.origin.x), 0, Number(cf.size.width), PILL_HEIGHT));
          tip.refresh();
        }
        const resizeKey = "r" + ++hoverKeys;
        let watched = null;
        function watchResizes(window) {
          const center = NSNotificationCenter.defaultCenter();
          if (watched) {
            try {
              center.removeObserver_name_object(tracker(), "NSWindowDidResizeNotification", watched);
            } catch (_) {
            }
            delete resizeTargets[resizeKey];
            watched = null;
          }
          if (!window) return;
          resizeTargets[resizeKey] = (w) => {
            if (closed || !parentWindow || !w || !parentWindow.isEqual(w) || holder.isHidden()) return;
            tip.dismiss();
            shield.place(parentWindow, holder.frame());
          };
          try {
            center.addObserver_selector_name_object(tracker(), NSSelectorFromString("atlWindowDidResize:"), "NSWindowDidResizeNotification", window);
            watched = window;
          } catch (_) {
            delete resizeTargets[resizeKey];
          }
        }
        return {
          update(next) {
            if (closed) return;
            const window = getWindow();
            if (!window) return;
            const textKey = [next.state, next.count].join("|");
            status = next;
            let resized = false;
            if (!holder.superview() || !holder.window() || !window.isEqual(holder.window())) {
              holder.removeFromSuperview();
              window.contentView().addSubview_positioned_relativeTo(holder, 1, null);
              parentWindow = window;
              scannedAt = -Infinity;
              setPulse(light, status.state !== "paused");
            }
            if (shield.attach(window)) watchResizes(window);
            if (textKey !== key) {
              render();
              key = textKey;
              resized = true;
            } else if (isDark(holder) !== dark) {
              dark = !dark;
              colour();
            }
            const now = clock(), size = window.contentView().frame().size, contentWidth = Number(size.width), contentHeight = Number(size.height);
            if (contentWidth !== width || scannedAt === -Infinity || now - scannedAt >= RESCAN_MS && isIdle()) {
              const current = holder.isHidden() ? null : { x: Number(holder.frame().origin.x), w: Number(holder.frame().size.width) };
              items = toolbarItems(window, current);
              scannedAt = now;
              width = contentWidth;
              height = contentHeight;
              place(window);
            } else if (resized || contentHeight !== height) {
              height = contentHeight;
              place(window);
            }
          },
          previewTooltip(name) {
            tip.preview(name);
          },
          close() {
            if (closed) return;
            closed = true;
            watchResizes(null);
            tip.close();
            for (const k of [toggleControl, stopControl, ...tipKeys]) releaseHover(k);
            setPulse(light, false);
            shield.close();
            holder.removeFromSuperview();
          }
        };
      }
      module.exports = { reviewWindow, buildReview, reviewLayout, REVIEW, stripHit, stripIndex, stripBoundary, dragTrim, fineX, FINE, activityMonitor, countdownRing, offer, offerText, centreOver, OFFER, settingsWindow, buildSettings, recordingIndicator, confirmFinish, confirmTrash, missingRecording, savedBanner, bannerLayout, BANNER, folderParts, MODE_NOTES, SETTINGS, placePill, menuModel, countText, capsuleWidth, indicatorWidth, indicatorLayout, hoverFill, pillGlyph, pausedGrey, lightRed, dividerTones, inkTone, pillIconSVG, PILL_ICONS, PILL, INDICATOR, LIGHT, TOOLTIP, tooltipText, tooltipLayout, videoLength };
    }
  });

  // src/destination.js
  var require_destination = __commonJS({
    "src/destination.js"(exports, module) {
      var RECENT_MAX = 5;
      function rootOf(framesFolder) {
        if (!framesFolder) return null;
        const parts = String(framesFolder).replace(/\/+$/, "").split("/");
        if (parts[parts.length - 1] === "Frames") parts.pop();
        parts.pop();
        return parts.join("/") || null;
      }
      var DRIVES = [
        [/\/Library\/Mobile Documents\/com~apple~CloudDocs(\/|$)/, "iCloud Drive"],
        [/\/Library\/Mobile Documents\//, "iCloud Drive"],
        [/\/Library\/CloudStorage\/GoogleDrive-/, "Google Drive"],
        [/\/Library\/CloudStorage\/Dropbox/, "Dropbox"],
        [/\/Library\/CloudStorage\/OneDrive/, "OneDrive"],
        [/\/Library\/CloudStorage\/Box/, "Box"],
        [/\/Library\/CloudStorage\/[^/]+/, "Cloud storage"]
      ];
      function driveOf(folder, real) {
        for (const candidate of [real, folder]) if (candidate) {
          for (const [pattern, name] of DRIVES) if (pattern.test(candidate)) return name;
        }
        if (folder && /^\/Users\/[^/]+\/Dropbox(\/|$)/.test(folder)) return "Dropbox";
        return null;
      }
      function whereLabel(folder, real) {
        return driveOf(folder, real) || "Only on this Mac";
      }
      function documentFolder(documentPath) {
        if (!documentPath) return null;
        const file = String(documentPath);
        if (!/\.sketch$/i.test(file)) return null;
        if (/\/Library\/(Application Support|Containers|Group Containers|Caches)\//.test(file)) return null;
        return file.slice(0, file.lastIndexOf("/")) || null;
      }
      function suggestion({ lastForDocument, documentPath, recent = [], defaultRoot, exists }) {
        const candidates = [lastForDocument, documentFolder(documentPath), recent[0], defaultRoot];
        return candidates.find((folder) => folder && exists(folder)) || null;
      }
      function menuFolders({ suggested, recent = [], defaultRoot, exists, max = RECENT_MAX + 2 }) {
        const out = [];
        for (const folder of [suggested, ...recent, defaultRoot]) if (folder && !out.includes(folder) && exists(folder)) out.push(folder);
        return out.slice(0, max);
      }
      function rememberRecent(recent, folder, max = RECENT_MAX) {
        if (!folder) return (recent || []).slice(0, max);
        return [folder, ...(recent || []).filter((f) => f !== folder)].slice(0, max);
      }
      function folderTitles(folders) {
        const base = (f) => String(f).split("/").filter(Boolean).pop() || f;
        const parent = (f) => String(f).split("/").filter(Boolean).slice(-2, -1)[0] || "";
        return folders.map((f) => folders.filter((g) => base(g) === base(f)).length > 1 ? base(f) + " \u2014 " + parent(f) : base(f));
      }
      function cloudLocation(real) {
        const m = String(real || "").match(/^.*?\/Library\/(Mobile Documents|CloudStorage\/([^/]+))\/(.+)$/);
        if (!m) return null;
        if (m[1] === "Mobile Documents") return { drive: "iCloud", path: m[3] };
        return { drive: m[2].split("-")[0], path: m[3] };
      }
      function cloudCandidates(location, home, list) {
        if (!location || !location.drive || !location.path || String(location.path).split("/").includes("..")) return [];
        if (location.drive === "iCloud") return [home + "/Library/Mobile Documents/" + location.path];
        const storage = home + "/Library/CloudStorage";
        let names = [];
        try {
          names = list(storage).map(String);
        } catch (_) {
        }
        return names.filter((name) => name === location.drive || name.startsWith(location.drive + "-")).sort().map((name) => storage + "/" + name + "/" + location.path);
      }
      module.exports = { cloudLocation, cloudCandidates, rootOf, driveOf, whereLabel, documentFolder, suggestion, menuFolders, rememberRecent, folderTitles, RECENT_MAX };
    }
  });

  // src/commands.js
  var require_commands = __commonJS({
    "src/commands.js"(exports, module) {
      var sketch = __require("sketch");
      var settings = __require("sketch/settings");
      var asyncAPI = __require("sketch/async");
      var timers = __require("timers");
      var fs = require_sketch_io();
      var { spawn } = require_child_process();
      var { selectedTarget, artboardChoices, touchedArtboard } = require_target();
      var { findEditedTarget, hasArtworkChange, onlyTouches } = require_follow();
      var { refreshFrames, setMac, ownFile, movePlan, saveEdit, createSession, loadSession, setSessionState, bindDocument, id, frameFormat, recordingFolder, trashTarget } = require_session();
      var path = __require("path");
      var { stamp, recordingTitle } = require_naming();
      var { tidyLegacyNames } = require_tidy();
      var { createRecorder } = require_recorder();
      var adapter = require_sketch_adapter();
      var { claim, forget, enqueue, drain, setStatus, recordingFor, liveFor, liveRecordings, latestEnded } = require_control();
      var { entryAction, lookup, rememberSession, rememberDismissal, rememberFinished, moveFolder, forgetFolder } = require_entry_policy();
      var { exportVideo } = require_video();
      var { keptFrames } = require_review();
      var ui = require_native_ui();
      var destination = require_destination();
      var terminal = ["stopped", "error", "suspended"];
      var CHANGED = "lastArtworkChangeV2";
      var IDLE_MS = 1e3;
      function macTag() {
        let tag = settings.settingForKey("macTag");
        if (!/^[a-z0-9]{4}$/.test(String(tag || ""))) {
          tag = Math.random().toString(36).slice(2, 6).padEnd(4, "0");
          settings.setSettingForKey("macTag", tag);
        }
        return String(tag);
      }
      setMac(macTag());
      function report(error) {
        sketch.UI.alert("Artboard Time-lapse", String(error.message || error));
      }
      function getDocument(documentId) {
        return sketch.getDocuments().find((doc) => doc.id === documentId);
      }
      function recordingIn(doc) {
        return doc ? liveFor(settings, doc.id) : null;
      }
      var ALREADY = "This document is already recording. Pause or finish it from its indicator first.";
      function documentKey(doc) {
        return settings.documentSettingForKey(doc, "recordingIdentity") || doc.id;
      }
      function ensureDocumentKey(doc, preferred) {
        let key = settings.documentSettingForKey(doc, "recordingIdentity");
        const linked = key && lookup(settings, key);
        if (!key || linked && linked.path && doc.path && linked.path !== doc.path) {
          key = preferred || id();
          settings.setDocumentSettingForKey(doc, "recordingIdentity", key);
        }
        return key;
      }
      function seenKey(doc) {
        return "entrySeen:" + documentKey(doc);
      }
      function mode() {
        return settings.settingForKey("recordingMode") || "ask";
      }
      function flag(key) {
        const value = settings.settingForKey(key);
        return value === true || value === 1 || String(value) === "true" || String(value) === "1";
      }
      function documentWindow(documentId) {
        const doc = getDocument(documentId);
        try {
          return doc && doc.sketchObject && doc.sketchObject.windowForSheet() || null;
        } catch (_) {
          return null;
        }
      }
      function reveal(folder) {
        NSWorkspace.sharedWorkspace().activateFileViewerSelectingURLs([NSURL.fileURLWithPath(folder)]);
      }
      function visible(doc) {
        const current = sketch.getSelectedDocument();
        return !current || current.id === doc.id;
      }
      function pickFolder(message, prompt) {
        const panel = NSOpenPanel.openPanel();
        panel.setMessage(message);
        if (prompt) panel.setPrompt(prompt);
        panel.setCanChooseDirectories(true);
        panel.setCanChooseFiles(false);
        panel.setAllowsMultipleSelection(false);
        panel.setCanCreateDirectories(true);
        return Number(panel.runModal()) === 1 ? String(panel.URL().path()) : null;
      }
      function tidyNames() {
        if (settings.sessionVariable("legacyNamesTidied")) return;
        settings.setSessionVariable("legacyNamesTidied", true);
        try {
          tidyLegacyNames(settings, { activeFolders: liveRecordings(settings).map((s) => s.folder).filter(Boolean), log: (message) => console.error("Time-lapse: " + message) });
        } catch (e) {
          console.error("Time-lapse tidy-up: " + String(e.message || e));
        }
      }
      function encoder() {
        let url;
        try {
          url = __command.pluginBundle().urlForResourceNamed("timelapse-encoder");
        } catch (_) {
          return null;
        }
        if (!url) return null;
        try {
          url.setResourceValue_forKey_error(null, NSURLQuarantinePropertiesKey, null);
        } catch (e) {
          console.error("Time-lapse encoder flag: " + String(e.message || e));
        }
        return String(url.path());
      }
      function review(session, { always = false } = {}) {
        const m = session.manifest;
        if (!(m.frames.length > 1 || !keptFrames(m).length || always && m.frames.length)) return void 0;
        return ui.reviewWindow({ name: m.title || m.name, folder: session.folder, frames: m.frames, edit: m.edit }) || null;
      }
      async function encode(session, { finishing = false, reviewed = false, edit: chosen } = {}) {
        const owed = finishing || !!session.manifest.videoPending;
        const edit = reviewed ? chosen : review(session);
        if (edit !== void 0) {
          if (!edit) {
            if (finishing) setSessionState(session, session.manifest.state, session.manifest.error, { videoPending: true });
            sketch.UI.message(finishing ? "No video made yet. Your snapshots are kept: use Export Time-lapse Video when you\u2019re ready." : "No video made.");
            return { cancelled: true };
          }
          saveEdit(session, edit);
        }
        sketch.UI.message("Creating your time-lapse\u2026");
        let result;
        try {
          result = await exportVideo(session, { encoderPath: encoder(), spawn, freeSpace: adapter.freeSpace });
        } catch (e) {
          if (finishing && e && e.lowSpace && !session.manifest.videoPending) {
            try {
              setSessionState(session, session.manifest.state, session.manifest.error, { videoPending: true });
            } catch (_) {
            }
          }
          throw e;
        }
        const cleared = owed && flag("deleteFrames") && deleteFrames(session);
        if (!cleared && session.manifest.videoPending) {
          try {
            const { videoPending: _done, ...rest } = loadSession(session.folder).manifest;
            setSessionState({ ...session, manifest: rest }, rest.state, rest.error);
          } catch (_) {
          }
        }
        const what = result && result.short ? "Time-lapse and 30-second version saved" : "Time-lapse saved";
        const text = what + " in \u201C" + path.basename(recordingFolder(session)) + "\u201D" + (cleared ? "." : ", with its frames.");
        if (!showSaved(session, text, result && result.path)) sketch.UI.message(text);
        return { ...result, framesDeleted: cleared };
      }
      function showSaved(session, text, file) {
        try {
          const doc = getDocument(session.manifest.documentId) || sketch.getSelectedDocument(), window = doc && documentWindow(doc.id);
          if (!window) return false;
          const target = file && fs.existsSync(file) ? file : recordingFolder(session);
          return !!ui.savedBanner({ window, text, onReveal: () => reveal(target) });
        } catch (e) {
          console.error("Time-lapse saved banner: " + String(e.message || e));
          return false;
        }
      }
      function deleteFrames(session) {
        const m = session.manifest;
        if (m.layout !== "recording" || !m.finishedAt || path.basename(session.folder) !== "Frames") return false;
        try {
          const left = m.frames.filter((frame) => {
            const file = path.join(session.folder, frame.file);
            try {
              fs.unlinkSync(file);
            } catch (_) {
            }
            return fs.existsSync(file);
          });
          if (left.length) {
            setSessionState(session, m.state, m.error, { frames: left });
            console.error("Time-lapse frame cleanup: " + left.length + " frame(s) could not be removed; kept session.json.");
            return false;
          }
          fs.unlinkSync(path.join(session.folder, "session.json"));
          for (const name of fs.readdirSync(session.folder).map(String)) if (/^frames-[a-z0-9]+\.json$/.test(name)) try {
            fs.unlinkSync(path.join(session.folder, name));
          } catch (_) {
          }
          try {
            fs.rmdirSync(session.folder);
          } catch (_) {
          }
          rememberFinished(settings, session);
          return true;
        } catch (e) {
          console.error("Time-lapse frame cleanup: " + String(e.message || e));
          return false;
        }
      }
      function fileBorn(docPath) {
        if (!docPath) return null;
        let file = String(docPath);
        try {
          file = decodeURIComponent(file);
        } catch (_) {
        }
        if (file.startsWith("file://")) file = file.slice(7);
        try {
          const born = Number(fs.statSync(file).birthtimeMs);
          return Number.isFinite(born) && born > 0 ? Math.round(born) : null;
        } catch (_) {
          return null;
        }
      }
      function reusedPath(doc, record) {
        if (!record) return false;
        if (record.born) {
          const born = fileBorn(doc.path);
          return born !== null && Math.abs(born - record.born) > 2e3;
        }
        if (!record.folder) return false;
        let m;
        try {
          m = JSON.parse(fs.readFileSync(path.join(record.folder, "session.json"), "utf8"));
        } catch (_) {
          return false;
        }
        if (m.documentId === doc.id || m.documentKey && m.documentKey === documentKey(doc) || !m.layerId) return false;
        try {
          return !doc.getLayerWithID(m.layerId);
        } catch (_) {
          return false;
        }
      }
      function recordFor(doc) {
        const pathRecord = doc.path && lookup(settings, "path:" + doc.path);
        if (pathRecord && !reusedPath(doc, pathRecord)) return pathRecord;
        const record = lookup(settings, documentKey(doc));
        return record && record.path && doc.path && record.path !== doc.path ? null : record;
      }
      function savedFor(doc) {
        const record = recordFor(doc);
        if (!record || !record.folder) return null;
        if (record.finished && !fs.existsSync(path.join(record.folder, "session.json"))) return null;
        const session = loadSession(record.folder);
        if (session.manifest.documentId !== doc.id) {
          if (session.manifest.documentKey !== documentKey(doc) && !(doc.path && record.path === doc.path)) throw Error("This recording belongs to another document.");
          bindDocument(session, doc.id, session.manifest.documentKey || documentKey(doc));
        }
        return session;
      }
      function missingFolder(record) {
        return !!(record && record.folder && !record.finished && !fs.existsSync(path.join(record.folder, "session.json")));
      }
      function folderLabel(folder) {
        const base = path.basename(folder);
        return base === "Frames" ? path.basename(path.dirname(folder)) : base;
      }
      function recoverMoved(doc, target, { finishing = false } = {}) {
        const record = recordFor(doc);
        if (!missingFolder(record)) return false;
        const name = folderLabel(record.folder);
        const choice = ui.missingRecording({ name, allowNew: !finishing });
        if (choice === "new") {
          forgetFolder(settings, record.folder);
          beginNew(doc, target);
          return true;
        }
        if (choice !== "find") return true;
        let folder = pickFolder("Find \u201C" + name + "\u201D: choose the recording\u2019s folder.");
        if (!folder) return true;
        if (!fs.existsSync(path.join(folder, "session.json")) && fs.existsSync(path.join(folder, "Frames", "session.json"))) folder = path.join(folder, "Frames");
        if (!fs.existsSync(path.join(folder, "session.json"))) throw Error("That folder isn\u2019t a time-lapse recording. Choose the recording\u2019s folder, or the Frames folder inside it.");
        const found = loadSession(folder).manifest;
        if (found.documentKey !== documentKey(doc) && found.documentId !== doc.id) throw Error("That folder holds a recording of a different document.");
        moveFolder(settings, record.folder, folder);
        if (settings.settingForKey("lastSession") === record.folder) settings.setSettingForKey("lastSession", folder);
        const session = savedFor(doc);
        if (finishing) {
          setSessionState(session, "stopped", null, { finishedAt: session.manifest.finishedAt || Date.now(), resumeState: null });
          settings.setSessionVariable(seenKey(doc), true);
          exportFolder(session.folder, { finishing: true });
          return true;
        }
        if (!session.manifest.finishedAt && session.manifest.state !== "stopped") {
          launch(session, true);
          return true;
        }
        sketch.UI.message("Found it. That recording is already finished; choose Start Recording to begin a new one.", doc);
        return true;
      }
      function moveRecording(session, doc) {
        const picked = pickFolder("Move \u201C" + (session.manifest.name || "this recording") + "\u201D and its frames into the folder you choose. Recording carries on there.", "Move Here");
        if (!picked) return false;
        let plan;
        try {
          plan = movePlan(session, fs.readdirSync(recordingFolder(session)), picked);
        } catch (e) {
          report(e);
          return false;
        }
        if (!plan) {
          sketch.UI.message("The recording is already in that folder.", doc);
          return false;
        }
        const old = session.folder;
        try {
          if (plan.container) fs.mkdirSync(plan.container);
          adapter.moveFolder(plan.from, plan.to);
        } catch (e) {
          if (plan.container) try {
            fs.rmdirSync(plan.container);
          } catch (_) {
          }
          report(Error("The recording couldn\u2019t be moved: " + String(e.message || e) + " It\u2019s still at " + recordingFolder(session) + ", and recording carries on there."));
          return false;
        }
        session.folder = plan.frames;
        moveFolder(settings, old, plan.frames);
        rememberLocation(doc, plan.frames);
        if (settings.settingForKey("lastSession") === old) settings.setSettingForKey("lastSession", plan.frames);
        settings.setSettingForKey(RECENT, destination.rememberRecent(recentFolders(), picked));
        sketch.UI.message("Recording moved to \u201C" + path.basename(picked) + "\u201D.", doc);
        return true;
      }
      var LOCATION = "recordingLocation";
      function rememberLocation(doc, folder) {
        const location = destination.cloudLocation(realFolder(folder)), saved = settings.documentSettingForKey(doc, LOCATION);
        const value = location ? { ...location, key: documentKey(doc) } : null;
        if (JSON.stringify(saved || null) !== JSON.stringify(value)) settings.setDocumentSettingForKey(doc, LOCATION, value);
      }
      function homeFolder() {
        try {
          return String(NSHomeDirectory());
        } catch (_) {
          return __require("os").homedir();
        }
      }
      function adoptShared(doc) {
        const record = recordFor(doc);
        if (record && (record.folder || record.dismissed)) return false;
        const location = settings.documentSettingForKey(doc, LOCATION);
        if (!location || !location.path || location.key && location.key !== documentKey(doc)) return false;
        const candidates = destination.cloudCandidates(location, homeFolder(), (folder) => fs.readdirSync(folder));
        const found = candidates.find((folder) => fs.existsSync(path.join(folder, "session.json")));
        let manifest = null;
        if (found) {
          try {
            manifest = JSON.parse(fs.readFileSync(path.join(found, "session.json"), "utf8"));
          } catch (_) {
            manifest = null;
          }
        }
        if (manifest && (manifest.documentKey === documentKey(doc) || manifest.documentId === doc.id)) {
          rememberSession(settings, { folder: found, manifest }, doc.path, fileBorn(doc.path));
          return true;
        }
        const expected = candidates[0] || "/" + location.drive + "/" + location.path;
        rememberSession(settings, { folder: expected, manifest: { documentKey: documentKey(doc), documentId: doc.id } }, doc.path, fileBorn(doc.path));
        return true;
      }
      function validateSavedTarget(doc, session) {
        const layer = doc.getLayerWithID(session.manifest.layerId);
        if (!layer || !layer.isFrame) throw Error("The recorded artboard is missing. Your frames are safe. Use New Recording to begin a separate session.");
      }
      function launch(session, restore = false) {
        let fiber, recorder, token;
        try {
          let publish2 = function(extra = {}) {
            const status2 = recorder.status(), value = { token, ...status2, ...extra }, serial = JSON.stringify(value);
            if (serial !== published) {
              setStatus(settings, token, { ...value, updatedAt: Date.now() });
              published = serial;
            }
            if (controls && !terminal.includes(status2.state)) controls.update(status2);
          }, cleanup2 = function() {
            if (cleaned) return;
            cleaned = true;
            if (timer !== void 0) timers.clearInterval(timer);
            if (controls) controls.close();
            recorder.dispose();
            publish2();
            if (!getDocument(doc.id)) settings.setSessionVariable(seenKey(doc), null);
          };
          var publish = publish2, cleanup = cleanup2;
          const doc = getDocument(session.manifest.documentId);
          if (!doc) throw Error("Open the recorded document first.");
          if (recordingIn(doc)) throw Error(ALREADY);
          validateSavedTarget(doc, session);
          const claimed = id();
          claim(settings, claimed, doc.id);
          token = claimed;
          bindDocument(session, doc.id, ensureDocumentKey(doc, session.manifest.documentKey));
          rememberSession(settings, session, doc.path, fileBorn(doc.path));
          rememberLocation(doc, session.folder);
          settings.setSettingForKey("lastSession", session.folder);
          settings.setSessionVariable(seenKey(doc), true);
          const lastChangeAt = () => {
            const changes = settings.sessionVariable(CHANGED) || {};
            return changes[session.manifest.documentId] || 0;
          };
          const activity = ui.activityMonitor(), idle = () => activity.idleFor(IDLE_MS);
          let openAt = -Infinity, open = true;
          const stillOpen = (id2) => {
            const now = Date.now();
            if (now - openAt >= 1e3) {
              open = adapter.documentIsOpen(id2);
              openAt = now;
            }
            return open;
          };
          fiber = asyncAPI.createFiber();
          recorder = createRecorder({ session, ...adapter, isIdle: idle, capture: (target) => {
            const m = session.manifest;
            return adapter.capture(target, frameFormat(m), session.folder, m.pixelWidth ? { width: m.pixelWidth, height: m.pixelHeight } : null);
          }, lastChangeAt, notify: (message) => sketch.UI.message(message, doc) });
          let timer, busyTick = false, cleaned = false, controls, published = "";
          fiber.onCleanup(cleanup2);
          async function run() {
            if (busyTick || cleaned) return;
            busyTick = true;
            try {
              activity.sample();
              if (session.manifest.documentId !== doc.id) {
                bindDocument(session, doc.id, documentKey(doc));
                rememberSession(settings, session, doc.path, fileBorn(doc.path));
              }
              let reviewed = false, trashAsked = false, moveAsked = false;
              for (const request of drain(settings, token)) {
                if (request.action === "suspend") continue;
                if (request.action === "follow" && adapter.documentIsOpen(doc.id)) await recorder.follow(request.target);
                if (request.action === "toggle") {
                  if (recorder.status().state === "recording") recorder.pause();
                  else if (adapter.documentIsOpen(doc.id)) await recorder.resume();
                }
                if (request.action === "move") {
                  if (!moveAsked) {
                    moveAsked = true;
                    moveRecording(session, doc);
                    publish2();
                  }
                  continue;
                }
                if (request.action === "trash") {
                  if (trashAsked) continue;
                  trashAsked = true;
                  let folder = session.folder;
                  try {
                    folder = trashTarget(session, fs.readdirSync(recordingFolder(session)));
                  } catch (_) {
                  }
                  if (!ui.confirmTrash({ name: session.manifest.name, count: session.manifest.frames.length, folder: path.basename(folder) })) continue;
                  await recorder.finish({ sample: false });
                  timers.clearInterval(timer);
                  if (controls) {
                    controls.close();
                    controls = null;
                  }
                  settings.setSessionVariable(seenKey(doc), true);
                  try {
                    adapter.trashFolder(folder);
                  } catch (_) {
                    report(Error("The recording stopped, but its folder couldn\u2019t be moved to the Trash. It\u2019s still at " + folder + ". You can delete it in Finder."));
                    cleanup2();
                    fiber.cleanup();
                    return;
                  }
                  forgetFolder(settings, session.folder);
                  rememberDismissal(settings, ensureDocumentKey(doc), doc.path, fileBorn(doc.path));
                  if (settings.settingForKey("lastSession") === session.folder) settings.setSettingForKey("lastSession", null);
                  cleanup2();
                  fiber.cleanup();
                  forget(settings, token);
                  sketch.UI.message("Recording moved to the Trash.", doc);
                  return;
                }
                if (request.action === "finish") {
                  if (reviewed) continue;
                  reviewed = true;
                  if (adapter.documentIsOpen(doc.id)) await recorder.capture();
                  if (terminal.includes(recorder.status().state)) break;
                  refreshFrames(session);
                  let edit;
                  try {
                    edit = review(session, { always: true });
                  } catch (e) {
                    report(e);
                    continue;
                  }
                  if (edit === null) {
                    const now = recorder.status().state;
                    publish2();
                    sketch.UI.message(now === "recording" ? "Still recording." : now === "paused" ? "Recording still paused." : "No video made.");
                    continue;
                  }
                  if (edit) saveEdit(session, edit);
                  const saved = await recorder.finish({ sample: false });
                  timers.clearInterval(timer);
                  if (controls) {
                    controls.close();
                    controls = null;
                  }
                  publish2({ state: "encoding" });
                  try {
                    await encode(saved, { finishing: true, reviewed: true, edit });
                  } finally {
                    cleanup2();
                    fiber.cleanup();
                  }
                  return;
                }
              }
              if (!stillOpen(doc.id)) {
                await recorder.suspend();
                cleanup2();
                fiber.cleanup();
                return;
              }
              await recorder.tick();
              publish2();
              if (terminal.includes(recorder.status().state)) {
                cleanup2();
                fiber.cleanup();
              }
            } catch (e) {
              report(e);
              cleanup2();
              fiber.cleanup();
            } finally {
              busyTick = false;
            }
          }
          (restore ? recorder.restore() : recorder.start()).then(() => {
            publish2();
            if (terminal.includes(recorder.status().state)) {
              cleanup2();
              fiber.cleanup();
              return;
            }
            const ask = (action) => {
              try {
                enqueue(settings, token, action);
              } catch (e) {
                report(e);
              }
            };
            controls = ui.recordingIndicator({ getWindow: () => documentWindow(session.manifest.documentId), onToggle: () => ask("toggle"), onFinish: () => ask("finish"), onTrash: () => ask("trash"), onMove: () => ask("move"), onShowFolder: () => reveal(recordingFolder(session)), isIdle: idle });
            publish2();
            sketch.UI.message(recorder.status().state === "paused" ? "Your recording is still paused." : restore ? "Continuing your recording." : "Recording started.", doc);
            timer = timers.setInterval(run, 250);
          }).catch((e) => {
            report(e);
            cleanup2();
            fiber.cleanup();
          });
          return true;
        } catch (e) {
          if (token) setStatus(settings, token, { token, state: "error", error: String(e.message || e), documentId: session.manifest.documentId, folder: session.folder, updatedAt: Date.now() });
          if (fiber) fiber.cleanup();
          report(e);
          return false;
        }
      }
      function recordingName(target) {
        const doc = getDocument(target.documentId);
        return recordingTitle(doc && doc.path, target.name);
      }
      function startRecording(target, folder) {
        if (liveFor(settings, target.documentId)) {
          report(Error(ALREADY));
          return false;
        }
        try {
          const session = createSession(folder, target, { title: recordingName(target), stamp: stamp(), frameFormat: flag("losslessFrames") ? "png" : "jpg" });
          const result = launch(session);
          if (result) {
            if (!savedRoot()) settings.setSettingForKey("captureRoot", folder);
            settings.setSettingForKey(RECENT, destination.rememberRecent(recentFolders(), folder));
          }
          return result;
        } catch (e) {
          report(e);
          return false;
        }
      }
      function savedRoot() {
        const saved = settings.settingForKey("captureRoot");
        return saved && fs.existsSync(saved) ? saved : null;
      }
      var RECENT = "recentFolders";
      function isFolder(folder) {
        try {
          return !!folder && fs.existsSync(folder) && fs.statSync(folder).isDirectory();
        } catch (_) {
          return false;
        }
      }
      function recentFolders() {
        const list = settings.settingForKey(RECENT);
        return Array.isArray(list) ? list.map(String) : [];
      }
      function realFolder(folder) {
        try {
          return String(NSString.stringWithString(folder).stringByResolvingSymlinksInPath());
        } catch (_) {
          return folder;
        }
      }
      function whereFolder(folder) {
        return destination.whereLabel(folder, realFolder(folder));
      }
      function lastFolderFor(doc) {
        const record = recordFor(doc);
        return record && record.folder ? destination.rootOf(record.folder) : null;
      }
      function suggestedFolder(doc) {
        return destination.suggestion({ lastForDocument: lastFolderFor(doc), documentPath: doc && doc.path, recent: recentFolders(), defaultRoot: savedRoot(), exists: isFolder });
      }
      function saveMenu(doc) {
        const folders = destination.menuFolders({ suggested: suggestedFolder(doc), recent: recentFolders(), defaultRoot: savedRoot(), exists: isFolder });
        return { folders, titles: destination.folderTitles, where: whereFolder, choose: () => pickFolder("Choose where to save this recording. It gets its own folder inside the one you choose.") };
      }
      function savedInFor(session) {
        const root = destination.rootOf(session.folder) || session.folder;
        return { title: path.basename(root), path: root, where: whereFolder(root) };
      }
      function recordingsRoot() {
        const saved = settings.settingForKey("captureRoot");
        if (savedRoot()) return saved;
        const picked = pickFolder(saved ? "Your time-lapse folder can\u2019t be found. Choose where to save time-lapses. Each recording gets its own folder inside it." : "Choose where to save this recording. It gets its own folder inside the one you choose, which also becomes your default folder in Settings.");
        if (picked) settings.setSettingForKey("captureRoot", picked);
        return picked;
      }
      function askForTarget(doc) {
        const choices = artboardChoices(doc);
        if (!choices.length) throw Error("This document has no artboards yet. Add an artboard, then start recording.");
        if (choices.length === 1) return choices[0].target;
        const labels = choices.map((choice) => choice.label), touched = touchedArtboard(doc);
        const initial = (choices.find((choice) => choice.target.layerId === touched) || choices[0]).label;
        let picked = null;
        sketch.UI.getInputFromUser("Which artboard do you want to record?", {
          type: sketch.UI.INPUT_TYPE.selection,
          possibleValues: labels,
          initialValue: initial,
          description: "Recording then follows your edits to same-sized artboards in this document."
        }, (error, value) => {
          if (error) return;
          const index = labels.indexOf(String(value));
          if (index >= 0) picked = choices[index].target;
        });
        return picked;
      }
      function beginNew(doc, target, automatic = false, folder = null) {
        if (recordingIn(doc) || !getDocument(doc.id)) return false;
        try {
          target = selectedTarget(doc);
        } catch (_) {
          target = target || null;
        }
        if (!target) {
          if (automatic) return false;
          target = askForTarget(doc);
          if (!target) return false;
        }
        folder = isFolder(folder) ? folder : suggestedFolder(doc) || (automatic ? null : recordingsRoot());
        if (!folder) return false;
        return startRecording(target, folder);
      }
      function promptNew(doc) {
        let target = null;
        try {
          target = selectedTarget(doc);
        } catch (_) {
          target = null;
        }
        if (!target) {
          target = askForTarget(doc);
          if (!target) return;
        }
        ui.offer({
          manual: true,
          name: target.name || "This document",
          destination: saveMenu(doc),
          getWindow: () => documentWindow(doc.id),
          isAvailable: () => !!getDocument(doc.id) && !recordingIn(doc),
          isVisible: () => visible(doc),
          onDismiss: () => {
          },
          onAccept: (_, folder) => {
            if (getDocument(doc.id) && !recordingIn(doc)) beginNew(doc, target, false, folder);
          }
        });
      }
      function start() {
        try {
          tidyNames();
          const doc = sketch.getSelectedDocument();
          if (!doc) throw Error("Open a document first.");
          if (recordingIn(doc)) throw Error(ALREADY);
          adoptShared(doc);
          if (recoverMoved(doc, null)) return;
          const session = savedFor(doc);
          if (session && !session.manifest.finishedAt && session.manifest.state !== "stopped") {
            launch(session, true);
            return;
          }
          promptNew(doc);
        } catch (e) {
          report(e);
        }
      }
      function startNew() {
        try {
          tidyNames();
          const doc = sketch.getSelectedDocument();
          if (!doc) throw Error("Open a document first.");
          if (recordingIn(doc)) throw Error(ALREADY);
          promptNew(doc);
        } catch (e) {
          report(e);
        }
      }
      function considerDocument(doc, event, target) {
        if (!doc || recordingIn(doc) || settings.sessionVariable(seenKey(doc))) return;
        adoptShared(doc);
        const record = recordFor(doc);
        let session = null;
        try {
          session = savedFor(doc);
        } catch (_) {
        }
        const action = entryAction({ event, hasTarget: !!target, mode: mode(), record, manifest: session && session.manifest });
        if (action === "none") {
          if (record && record.dismissed && !record.folder) settings.setSessionVariable(seenKey(doc), true);
          return;
        }
        settings.setSessionVariable(seenKey(doc), true);
        if (action === "recover" && missingFolder(record)) {
          try {
            recoverMoved(doc, target);
          } catch (e) {
            report(e);
          }
          return;
        }
        if (action === "recover") {
          report(Error("This document\u2019s recording needs attention. Its saved frames have been kept. Use Start Recording to retry, Export Time-lapse Video to choose its folder, or Start New Recording."));
          return;
        }
        if (action === "resume" || action === "restore-paused") {
          launch(session, true);
          return;
        }
        if (action === "start-new" && (savedRoot() || recentFolders().length) && suggestedFolder(doc)) {
          beginNew(doc, target, true);
          return;
        }
        const resume = action === "prompt-resume";
        ui.offer({
          resume,
          name: session ? session.manifest.name : target && target.name || "This document",
          destination: resume ? null : saveMenu(doc),
          savedIn: resume && session ? savedInFor(session) : null,
          getWindow: () => documentWindow(doc.id),
          isAvailable: () => !!getDocument(doc.id) && !recordingIn(doc),
          isVisible: () => visible(doc),
          onDismiss: () => {
            if (!resume) {
              const key = ensureDocumentKey(doc);
              rememberDismissal(settings, key, doc.path, fileBorn(doc.path));
              settings.setSessionVariable(seenKey(doc), true);
            }
          },
          onAccept: (automatic, folder) => {
            if (!getDocument(doc.id) || recordingIn(doc)) return;
            const success = resume ? launch(session, true) : beginNew(doc, target, false, folder);
            if (success && automatic) settings.setSettingForKey("recordingMode", "auto");
          }
        });
      }
      function onDocumentChanged(context) {
        try {
          const doc = sketch.getSelectedDocument();
          if (!doc) return;
          const changes = Array.from(context.actionContext || []).map((change) => ({ path: String(change.fullPath()), type: Number(change.type()) }));
          if (!hasArtworkChange(changes)) return;
          const active = recordingIn(doc);
          if (active) {
            if (!["recording", "paused"].includes(active.state)) return;
            settings.setSessionVariable(CHANGED, { ...settings.sessionVariable(CHANGED) || {}, [doc.id]: Date.now() });
            if (onlyTouches(doc, changes, active.layerId)) return;
            const target2 = findEditedTarget(doc, changes);
            if (target2 && target2.width === active.width && target2.height === active.height) enqueue(settings, active.token, "follow", target2);
            return;
          }
          if (mode() === "manual" || settings.sessionVariable(seenKey(doc))) return;
          const target = findEditedTarget(doc, changes);
          if (target) considerDocument(doc, "edit", target);
        } catch (e) {
          console.error("Time-lapse edit handler: " + String(e.message || e));
        }
      }
      function actionDocument(context) {
        const native = context && context.actionContext && context.actionContext.document || context && context.document;
        if (!native) return null;
        try {
          return sketch.fromNative(native);
        } catch (_) {
          return null;
        }
      }
      function onOpenDocument(context) {
        tidyNames();
        const doc = actionDocument(context);
        if (!doc) return;
        settings.setSessionVariable(seenKey(doc), null);
        const fiber = asyncAPI.createFiber();
        timers.setTimeout(() => {
          try {
            considerDocument(getDocument(doc.id), "open");
          } finally {
            fiber.cleanup();
          }
        }, 600);
      }
      function onCloseDocument(context) {
        const doc = actionDocument(context);
        if (!doc) return;
        settings.setSessionVariable(seenKey(doc), null);
        const active = recordingIn(doc);
        if (active && ["recording", "paused"].includes(active.state)) enqueue(settings, active.token, "suspend");
      }
      function toggle() {
        try {
          const active = recordingIn(sketch.getSelectedDocument());
          if (!active) throw Error("This document isn\u2019t recording. Choose Start Recording to record an artboard.");
          enqueue(settings, active.token, "toggle");
        } catch (e) {
          report(e);
        }
      }
      function finish() {
        const doc = sketch.getSelectedDocument(), running = recordingIn(doc);
        if (running) {
          try {
            enqueue(settings, running.token, "finish");
          } catch (e) {
            report(e);
          }
          return;
        }
        const active = doc && recordingFor(settings, doc.id) || latestEnded(settings);
        try {
          if (doc && recoverMoved(doc, null, { finishing: true })) return;
          const session = doc && savedFor(doc);
          if (session && liveRecordings(settings).length && !ui.confirmFinish({ name: session.manifest.name, count: session.manifest.frames.length })) return;
          if (session) {
            setSessionState(session, "stopped", null, { finishedAt: Date.now(), resumeState: null });
            settings.setSessionVariable(seenKey(doc), true);
            exportFolder(session.folder, { finishing: true });
            return;
          }
          if (active && active.folder) {
            exportFolder(active.folder, { finishing: true });
            return;
          }
          throw Error("No recording for this document. Use Export Time-lapse Video to choose one.");
        } catch (e) {
          report(e);
        }
      }
      function status() {
        const doc = sketch.getSelectedDocument(), mine = doc && recordingFor(settings, doc.id);
        const list = [...mine ? [mine] : [], ...liveRecordings(settings).filter((s) => !mine || s.token !== mine.token)];
        if (!list.length) {
          sketch.UI.alert("Artboard Time-lapse", "No active recording. Choose Start Recording to record an artboard.");
          return;
        }
        sketch.UI.alert("Artboard Time-lapse", list.map((active) => `${active.name || "Artboard"}
${active.state} \xB7 ${active.count || 0} saved frames
${active.folder || ""}${active.error ? "\n\n" + active.error : ""}`).join("\n\n"));
      }
      function preferences() {
        try {
          tidyNames();
          const result = ui.settingsWindow({
            mode: mode(),
            root: settings.settingForKey("captureRoot") || null,
            deleteFrames: flag("deleteFrames"),
            lossless: flag("losslessFrames"),
            chooseFolder: () => pickFolder("Choose where to save your time-lapses. Each recording gets its own folder inside it."),
            showFolder: (folder) => {
              if (folder && fs.existsSync(folder)) NSWorkspace.sharedWorkspace().openURL(NSURL.fileURLWithPath(folder));
            }
          });
          if (!result) return;
          if (result.root) settings.setSettingForKey("captureRoot", result.root);
          if (result.mode === "auto" && !savedRoot()) {
            const picked = pickFolder("Record automatically saves into this folder. Each recording gets its own folder inside it.");
            if (picked) settings.setSettingForKey("captureRoot", picked);
          }
          settings.setSettingForKey("recordingMode", result.mode);
          settings.setSettingForKey("deleteFrames", !!result.deleteFrames);
          settings.setSettingForKey("losslessFrames", !!result.lossless);
          sketch.UI.message("Time-lapse settings saved.");
        } catch (e) {
          report(e);
        }
      }
      function exportFolder(folder, options = {}) {
        let fiber;
        try {
          const session = loadSession(folder);
          fiber = asyncAPI.createFiber();
          encode(session, options).catch(report).finally(() => fiber.cleanup());
        } catch (e) {
          if (fiber) fiber.cleanup();
          report(e);
        }
      }
      function exportSaved() {
        try {
          tidyNames();
          const folder = pickFolder("Choose a recording\u2019s Frames folder (or an older session folder) containing session.json.");
          if (folder) exportFolder(folder);
        } catch (e) {
          report(e);
        }
      }
      module.exports = { onDocumentChanged, onOpenDocument, onCloseDocument, start, startNew, startRecording, launch, considerDocument, toggle, finish, status, preferences, exportSaved, exportFolder };
    }
  });
  return require_commands();
})();
var start = function(context) { return TimeLapse.start(context); };
var startNew = function(context) { return TimeLapse.startNew(context); };
var toggle = function(context) { return TimeLapse.toggle(context); };
var finish = function(context) { return TimeLapse.finish(context); };
var status = function(context) { return TimeLapse.status(context); };
var exportSaved = function(context) { return TimeLapse.exportSaved(context); };
var preferences = function(context) { return TimeLapse.preferences(context); };
var onDocumentChanged = function(context) { return TimeLapse.onDocumentChanged(context); };
var onOpenDocument = function(context) { return TimeLapse.onOpenDocument(context); };
var onCloseDocument = function(context) { return TimeLapse.onCloseDocument(context); };
