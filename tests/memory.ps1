$ErrorActionPreference = 'Stop'
$started = Get-Date
$run = Start-Process -FilePath node.exe -ArgumentList 'tests/load.mjs' -WindowStyle Hidden -PassThru -RedirectStandardOutput "$pwd\load.log" -RedirectStandardError "$pwd\load-error.log"
foreach ($label in 'blank','opened','loaded'){
  $log = "$label.log"
  while (-not $run.HasExited -and ((Get-Date)-$started).TotalSeconds -lt 70) {
    if((Test-Path $log) -and (Get-Item $log).LastWriteTime -gt $started){
      $ids = Get-Content $log
      $procs = Get-Process -Id $ids -ErrorAction SilentlyContinue | Where-Object ProcessName -eq chrome
      [pscustomobject]@{
       Phase=$label
       Processes=$procs.Count
       WorkingSetMiB=[Math]::Round(($procs|Measure-Object WorkingSet64 -Sum).Sum/1MB,1)
       PrivateMiB=[Math]::Round(($procs|Measure-Object PrivateMemorySize64 -Sum).Sum/1MB,1)
      }
      break
    }
    Start-Sleep -Milliseconds 150
  }
}
Get-Content load.log,load-error.log

