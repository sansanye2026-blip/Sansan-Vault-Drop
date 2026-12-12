import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const [build,destination,compiler='makensis']=process.argv.slice(2);
if(!build||!destination)throw Error('node scripts/windows-installer.mjs <应用目录> <安装包.exe> [makensis]');
const source=await fs.realpath(build);
await fs.access(path.join(source,'Sansan Vault.exe'));
const {version}=JSON.parse(await fs.readFile(new URL('../package.json',import.meta.url)));
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'vault-installer-'));
const files=[],dirs=[];
async function walk(sub){
  for(const e of await fs.readdir(path.join(source,sub),{withFileTypes:true})){
    const rel=path.join(sub,e.name);
    if(e.isDirectory()){dirs.push(rel);await walk(rel);}
    else if(e.isFile())files.push(rel);
  }
}
await walk('');
const ns=str=>str.replaceAll('$','$$').replaceAll('"','$\\"');
const win=str=>ns(str.split(path.sep).join('\\'));
const groups=Map.groupBy(files,f=>path.dirname(f));
const copy=Array.from(groups,([dir,items])=>['SetOutPath "$INSTDIR'+(dir==='.'?'':'\\'+win(dir))+'"',...items.map(f=>'File "'+ns(path.join(source,f))+'"')].join('\n')).join('\n');
const remove=[...files.map(f=>'Delete "$INSTDIR\\'+win(f)+'"'),...dirs.reverse().map(d=>'RMDir "$INSTDIR\\'+win(d)+'"')].join('\n');
const icon=fileURLToPath(new URL('../app/media/icon.ico',import.meta.url));
const nsi=String.raw`Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "Sansan Vault Drop 内测版"
OutFile "${ns(path.resolve(destination))}"
InstallDir "$LOCALAPPDATA\Programs\Sansan Vault"
RequestExecutionLevel user
Icon "${ns(icon)}"
UninstallIcon "${ns(icon)}"
SetCompressor /FINAL lzma
VIProductVersion "${version}.0"
VIAddVersionKey "ProductName" "Sansan Vault"
VIAddVersionKey "CompanyName" "SansanYe"
VIAddVersionKey "LegalCopyright" "Copyright SansanYe"
VIAddVersionKey "FileDescription" "Sansan Vault Drop 内测版安装程序"
VIAddVersionKey "FileVersion" "${version}"
!define MUI_ICON "${ns(icon)}"
!define MUI_UNICON "${ns(icon)}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Sansan Vault.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
Function .onInit
  ${'${IfNot}'} ${'${RunningX64}'}
    MessageBox MB_OK "此安装包需要 64 位 Windows。"
    Abort
  ${'${EndIf}'}
FunctionEnd
Section
  SetShellVarContext current
  ${copy}
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Sansan Vault.lnk" "$INSTDIR\Sansan Vault.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SansanVaultPublic" "DisplayName" "Sansan Vault Drop 内测版"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SansanVaultPublic" "DisplayVersion" "${version}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SansanVaultPublic" "Publisher" "SansanYe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SansanVaultPublic" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  ReadRegStr $0 HKCU "Software\Classes\sansan-vault-public\shell\open\command" ""
  StrLen $1 '"$INSTDIR\Sansan Vault.exe"'
  StrCpy $0 $0 $1
  StrCmp $0 '"$INSTDIR\Sansan Vault.exe"' 0 +2
  DeleteRegKey HKCU "Software\Classes\sansan-vault-public"
  ${remove}
  Delete "$SMPROGRAMS\Sansan Vault.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SansanVaultPublic"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
`;
try{
  const file=path.join(temp,'installer.nsi');
  await fs.mkdir(path.dirname(path.resolve(destination)),{recursive:true});
  await fs.writeFile(file,'\uFEFF'+nsi);
  execFileSync(compiler,['-V2',file],{stdio:'inherit'});
}finally{await fs.rm(temp,{recursive:true,force:true});}
