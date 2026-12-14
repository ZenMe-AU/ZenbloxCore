$ErrorActionPreference = 'Stop'

$ErrorActionPreference = 'Stop'

# 1. Check that the runner can find Copilot CLI on PATH.
$copilot = Get-Command copilot -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $copilot) {
    throw '[CLI availability check] Expected the runner to find Copilot CLI on PATH, but the executable was missing.'
}

# 2. Create a unique marker so the reply can be tied to this run's input.
$expectedReply = "COPILOT_SMOKE_$([guid]::NewGuid().ToString('N'))"
$prompt = "On the first line reply with exactly $expectedReply. On the next line, briefly review this test: expect(1 + 2).toBe(3)."

# 3. Send the prompt through stdin with tools and interactive questions disabled.
# Capture the reply from stdout and save the CLI exit code immediately.
$response = $prompt | & $copilot.Source --no-ask-user --silent '--available-tools='
$copilotExitCode = $LASTEXITCODE

# 4. Check that Copilot CLI can complete a request using the runner's credentials.
if ($copilotExitCode -ne 0) {
    throw "[Copilot request check] Expected the non-interactive request sent through stdin to complete with exit code 0. Copilot CLI exited with code $copilotExitCode. Check the CLI error above for the cause."
}

# 5. Check that the successful request produced a non-empty reply on stdout.
$actualReply = ($response -join "`n").Trim()
if ([string]::IsNullOrWhiteSpace($actualReply)) {
    throw '[Reply output check] Expected Copilot to write a non-empty reply to stdout. The CLI exited successfully and stdout was empty or contained only whitespace.'
}

# 6. Check the unique marker and that a review was returned.
$replyLines = $actualReply -split "`r?`n", 2
if ($replyLines[0].Trim() -cne $expectedReply) {
    throw "[Prompt-to-reply check] Expected the first line to match '$expectedReply'. Copilot returned a different reply."
}
if ($replyLines.Count -lt 2 -or [string]::IsNullOrWhiteSpace($replyLines[1])) {
    throw '[Review output check] Expected a brief review after the marker.'
}

# 7. Report that the request completed and returned the expected reply.
Write-Host $replyLines[1].Trim()
Write-Host 'Copilot smoke test passed. The stdin prompt produced the expected reply and review.'