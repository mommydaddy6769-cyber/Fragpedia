taskkill /F /IM node.exe 2>$null
Start-Sleep 2
Start-Process "node" -ArgumentList "--import tsx server.ts" -RedirectStandardOutput server_out.log -RedirectStandardError server_err.log -NoNewWindow
Start-Sleep 5
Get-Content server_out.log
Get-Content server_err.log