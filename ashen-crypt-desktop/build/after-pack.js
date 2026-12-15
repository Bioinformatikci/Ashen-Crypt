// electron-builder afterPack hook: sets exe icon + version info in pure JS (no wine / rcedit).
const fs = require('fs');
const path = require('path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const exePath = path.join(context.appOutDir, context.packager.appInfo.productFilename + '.exe');
  const pkg = context.packager.appInfo;
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath));
  const res = ResEdit.NtExecutableResource.from(exe);

  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries, 1, 1033, ico.icons.map(i => i.data));

  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  const ver = pkg.version.split('.').map(Number);
  while (ver.length < 3) ver.push(0);
  vi.setFileVersion(ver[0], ver[1], ver[2], 0, 1033);
  vi.setProductVersion(ver[0], ver[1], ver[2], 0, 1033);
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    ProductName: pkg.productName, FileDescription: pkg.productName,
    InternalName: pkg.productName, OriginalFilename: pkg.productFilename + '.exe',
    CompanyName: 'Ashen Crypt', LegalCopyright: '',
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • afterPack: icon + version info written to ' + path.basename(exePath));
};
