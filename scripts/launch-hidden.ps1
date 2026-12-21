param(
  [Parameter(Mandatory = $true)][string]$CommandLine,
  [Parameter(Mandatory = $true)][string]$WorkingDirectory
)

$ErrorActionPreference = "Stop"
try {
  $startup = New-CimInstance -ClassName Win32_ProcessStartup -Namespace root/cimv2 -ClientOnly -Property @{ ShowWindow = [uint16]0 }
  $created = Invoke-CimMethod -ClassName Win32_Process -Namespace root/cimv2 -MethodName Create -Arguments @{
    CommandLine = $CommandLine
    CurrentDirectory = $WorkingDirectory
    ProcessStartupInformation = $startup
  }
  if ($created.ReturnValue -ne 0 -or $created.ProcessId -le 0) {
    throw "Win32_Process.Create returned $($created.ReturnValue)"
  }
  [Console]::Out.WriteLine($created.ProcessId)
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
