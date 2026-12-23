# Builds public/downloads/SkyparkPrinter.exe with the compiler that ships with Windows.
$ErrorActionPreference = 'Stop'
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$out = Join-Path $PSScriptRoot '..\public\downloads\SkyparkPrinter.exe'
$refs = 'System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Web.Extensions.dll','System.Management.dll','System.Security.dll' | ForEach-Object { "/r:$_" }
& $csc /nologo /target:winexe /platform:anycpu /optimize+ /warn:4 $refs "/win32icon:$PSScriptRoot\app.ico" "/win32manifest:$PSScriptRoot\app.manifest" "/out:$out" "$PSScriptRoot\Program.cs"
if ($LASTEXITCODE) { exit 1 }
Get-Item $out | Select-Object Name, Length
