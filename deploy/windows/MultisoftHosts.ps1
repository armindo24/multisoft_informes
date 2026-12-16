function Get-MultisoftHostsContent {
    param([string[]]$Lines, [string]$ServerIP, [string]$HostName)
    foreach ($line in $Lines) {
        $parts = $line -split '#', 2
        $fields = @($parts[0].Trim() -split '\s+' | Where-Object { $_ })
        if ($fields.Count -ge 2 -and @($fields | Select-Object -Skip 1) -contains $HostName) {
            $remaining = @($fields | Select-Object -Skip 1 | Where-Object { $_ -ine $HostName })
            if ($remaining.Count) {
                $replacement = $fields[0] + "`t" + ($remaining -join ' ')
                if ($parts.Count -gt 1) { $replacement += ' #' + $parts[1] }
                $replacement
            } elseif ($parts.Count -gt 1) {
                '#' + $parts[1]
            }
        } else {
            $line
        }
    }
    $ServerIP + "`t" + $HostName.ToLowerInvariant()
}
