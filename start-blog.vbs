Option Explicit

Dim shell, fso, root, command, exitCode
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(WScript.ScriptFullName)
command = "node.exe " & Chr(34) & root & "\scripts\blog.mjs" & Chr(34) & " start"

On Error Resume Next
exitCode = shell.Run(command, 0, True)
If Err.Number <> 0 Then
  MsgBox "ARKHEON could not start. Make sure Node.js 24 or newer is installed and available in PATH.", vbExclamation, "ARKHEON"
  WScript.Quit 1
End If
On Error GoTo 0

If exitCode <> 0 Then
  MsgBox "ARKHEON could not start. Run npm.cmd run logs in the project folder to inspect the logs.", vbExclamation, "ARKHEON"
End If
