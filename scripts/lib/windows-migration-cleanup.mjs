// Generated alongside the rest of the installer include. Progress markers use
// the compact, ordered JSON written by portable-import.mjs, including legacy names.
export function windowsMigrationCleanup(distribution) {
  return String.raw`
; $0 is the candidate name suffix. $3 is 0 only for a canonical randomUUID.
Function un.EduAgentMigrationUUID
  StrCpy $3 13
  StrLen $2 $0
  StrCmp $2 36 0 done
  StrCpy $2 0
  @{while} $2 < 36
    StrCpy $1 $0 1 $2
    @{if} $2 == 8
    @{orIf} $2 == 13
    @{orIf} $2 == 18
    @{orIf} $2 == 23
      StrCmpS $1 "-" 0 done
    @{elseif} $2 == 14
      StrCmpS $1 "4" 0 done
    @{elseif} $2 == 19
      StrCmpS $1 "8" next
      StrCmpS $1 "9" next
      StrCmpS $1 "a" next
      StrCmpS $1 "b" next done
    @{else}
      Push $0
      StrCpy $0 $1
      Call un.EduAgentMigrationHex
      Pop $0
      StrCmp $1 1 0 done
    @{endif}
next:
    IntOp $2 $2 + 1
  @{endWhile}
  StrCpy $3 0
done:
FunctionEnd

Function un.EduAgentMigrationHex
  StrCmpS $0 "a" yes
  StrCmpS $0 "b" yes
  StrCmpS $0 "c" yes
  StrCmpS $0 "d" yes
  StrCmpS $0 "e" yes
  StrCmpS $0 "f" yes
  Call un.EduAgentMigrationDigit
  Return
yes:
  StrCpy $1 1
FunctionEnd

Function un.EduAgentMigrationDigit
  StrCmpS $0 "0" yes
  StrCmpS $0 "1" yes
  StrCmpS $0 "2" yes
  StrCmpS $0 "3" yes
  StrCmpS $0 "4" yes
  StrCmpS $0 "5" yes
  StrCmpS $0 "6" yes
  StrCmpS $0 "7" yes
  StrCmpS $0 "8" yes
  StrCmpS $0 "9" yes
  StrCpy $1 0
  Return
yes:
  StrCpy $1 1
FunctionEnd

; Consume a canonical decimal prefix from $0, leaving its delimiter in $0.
; $4 receives the exact digits. Callers check the range needed by the field.
Function un.EduAgentMigrationNumber
  StrCpy $4 ""
  StrCpy $2 $0 1
  StrCmpS $2 "0" zero
number:
  StrCpy $2 $0 1
  Push $0
  StrCpy $0 $2
  Call un.EduAgentMigrationDigit
  Pop $0
  StrCmp $1 1 0 done
  StrLen $3 $4
  IntCmp $3 16 invalid 0 invalid
  StrCpy $4 "$4$2"
  StrCpy $0 $0 "" 1
  Goto number
zero:
  StrCpy $4 "0"
  StrCpy $0 $0 "" 1
  Return
invalid:
  StrCpy $4 ""
done:
FunctionEnd

; $4 is a PID string. $3 = 0 only after confirming the owner is gone.
Function un.EduAgentMigrationOwnerExited
  StrCpy $3 13
  StrLen $2 $4
  IntCmp $2 10 0 range done
  System::Call 'kernel32::CompareStringOrdinal(w r4, i -1, w "2147483647", i -1, i 0)i.r2'
  IntCmp $2 2 0 range done
range:
  IntCmp $4 0 done done 0
  System::Call 'kernel32::OpenProcess(i 0x1000, i 0, i r4)p.r1 ?e'
  Pop $2
  StrCpy $3 170
  @{if} $1 == 0
    ; ERROR_INVALID_PARAMETER for a valid nonzero PID means it no longer exists.
    @{if} $2 == 87
      StrCpy $3 0
    @{endif}
    Return
  @{endif}
  System::Call 'kernel32::GetExitCodeProcess(p r1, *i .r2)i.r0'
  System::Call 'kernel32::CloseHandle(p r1)'
  @{if} $0 != 0
  @{andIf} $2 != 259
    StrCpy $3 0
  @{endif}
done:
FunctionEnd

; Delete only an ordinary, non-reparse file, using its verified handle.
Function un.DeleteEduAgentMigrationFile
  !insertmacro EduAgentOpenEntry 0x10001
  @{if} $1 == -1
    StrCpy $3 0
    @{if} $2 != 2
    @{andIf} $2 != 3
      StrCpy $3 $2
      !insertmacro EduAgentRecordCleanupError $2
    @{endif}
    Return
  @{endif}
  Call un.DeletePinnedEduAgentMigrationFile
  System::Call 'kernel32::CloseHandle(p r1)'
FunctionEnd

Function un.DeletePinnedEduAgentMigrationFile
  Call un.ReadEduAgentEntryAttributes
  @{if} $3 == 0
    IntOp $2 $2 & 0x410
    @{if} $2 == 0
      System::Call 'kernel32::SetFileInformationByHandle(p r1, i 21, *i 0x13, i 4)i.r3 ?e'
      Pop $2
      @{if} $3 == 0
        StrCpy $3 $2
        !insertmacro EduAgentRecordCleanupError $2
      @{else}
        StrCpy $3 0
      @{endif}
    @{else}
      StrCpy $3 13
      !insertmacro EduAgentRecordCleanupError 13
    @{endif}
  @{else}
    !insertmacro EduAgentRecordCleanupError $3
  @{endif}
FunctionEnd

; $R0 is the find handle, $R7 the WIN32_FIND_DATAW buffer, $R1 the name.
; An empty name ends enumeration; $2 distinguishes exhaustion from failure.
Function un.FirstEduAgentMigrationEntry
  StrCpy $R0 -1
  StrCpy $R1 ""
  System::Alloc 592
  Pop $R7
  StrCpy $2 8
  StrCmp $R7 0 done
  System::Call 'kernel32::FindFirstFileW(w r0, p r17)p.r10 ?e'
  Pop $2
  StrCmp $R0 -1 noEntry
  Call un.ReadEduAgentMigrationEntryName
  Return
noEntry:
  StrCmp $2 2 noMatch
  StrCmp $2 3 noMatch
  StrCmp $2 0 0 done
  StrCpy $2 13
  Return
noMatch:
  StrCpy $2 0
done:
FunctionEnd

Function un.NextEduAgentMigrationEntry
  StrCpy $R1 ""
  System::Call 'kernel32::FindNextFileW(p r10, p r17)i.r1 ?e'
  Pop $2
  StrCmp $1 0 noEntry
  Call un.ReadEduAgentMigrationEntryName
  Return
noEntry:
  StrCmp $2 18 exhausted
  StrCmp $2 0 0 done
  StrCpy $2 13
  Return
exhausted:
  StrCpy $2 0
done:
FunctionEnd

Function un.ReadEduAgentMigrationEntryName
  IntOp $1 $R7 + 44
  System::Call '*$1(&w260 .r11)'
  StrCpy $2 0
FunctionEnd

Function un.CloseEduAgentMigrationEnumeration
  StrCmp $R0 -1 free
  System::Call 'kernel32::FindClose(p r10)'
free:
  StrCmp $R7 0 done
  System::Free $R7
done:
FunctionEnd

; $R4 is 0 when checking the gate ($9), 1 when removing exited owners.
; A valid claim suffix is <UUID>-<PID>-<UUID>.
Function un.ScanEduAgentMigrationClaims
  StrCpy $0 "$6\EduAgent\@DIST@.migration-*"
  Call un.FirstEduAgentMigrationEntry
claim:
  StrCmp $R1 "" claimsDone
  StrCpy $0 $R1 @CLAIM_LENGTH@
  StrCmpS $0 "@DIST@.migration-" 0 nextClaim
  StrCpy $0 $R1 36 @CLAIM_LENGTH@
  Call un.EduAgentMigrationUUID
  StrCmp $3 0 0 nextClaim
  StrCpy $0 $R1 1 @CLAIM_SEPARATOR@
  StrCmpS $0 "-" 0 nextClaim
  StrCpy $0 $R1 "" @CLAIM_PID@
  Call un.EduAgentMigrationNumber
  StrCmp $4 "" nextClaim
  StrCpy $R2 $4
  StrCpy $1 $0 1
  StrCmpS $1 "-" 0 nextClaim
  StrCpy $0 $0 "" 1
  Call un.EduAgentMigrationUUID
  StrCmp $3 0 0 nextClaim
  StrCpy $4 $R2
  Call un.EduAgentMigrationOwnerExited
  @{if} $R4 == 0
  @{andIf} $3 != 0
    StrCpy $2 $3
    Goto claimsDone
  @{elseif} $R4 == 1
  @{andIf} $3 == 0
    StrCpy $0 "$6\EduAgent\$R1"
    Call un.DeleteEduAgentMigrationFile
  @{endif}
nextClaim:
  Call un.NextEduAgentMigrationEntry
  Goto claim
claimsDone:
  @{if} $2 != 0
    @{if} $R4 == 0
      StrCpy $9 $2
    @{else}
      !insertmacro EduAgentRecordCleanupError $2
    @{endif}
  @{endif}
  Call un.CloseEduAgentMigrationEnumeration
FunctionEnd

; Rename the pinned intent ($R3) to the basename in $0 without replacing another file.
; x86 FILE_RENAME_INFORMATION: flags, RootDirectory, byte length, then UTF-16 name.
; $2 returns a Win32 error or 0.
Function un.RenameEduAgentMigrationIntent
  StrLen $1 $0
  IntOp $1 $1 * 2
  IntOp $5 $1 + 14
  System::Alloc $5
  Pop $4
  StrCpy $2 8
  StrCmp $4 0 done
  ; x86 IO_STATUS_BLOCK has two pointer-sized fields.
  System::Alloc 8
  Pop $R5
  StrCmp $R5 0 freeRename
  System::Call '*$4(i 0, p 0, i r1)'
  IntOp $1 $4 + 12
  System::Call 'kernel32::lstrcpyW(p r1, w r0)p'
  ; FileRenameInformation (10) resolves a simple name in the source directory.
  ; A Win32 full-path rename tries to reopen the write-protected parent directory.
  System::Call 'ntdll::NtSetInformationFile(p r13, p r15, p r4, i r5, i 10)i.r3'
  StrCpy $2 0
  @{if} $3 != 0
    System::Call 'ntdll::RtlNtStatusToDosError(i r3)i.r2'
  @{endif}
  System::Free $R5
freeRename:
  System::Free $4
done:
FunctionEnd

Function un.RevokeEduAgentMigrationIntent
  ; N0: leave the intent untouched if migration is already in progress.
  StrCpy $9 0
  StrCpy $R4 0
  Call un.ScanEduAgentMigrationClaims
  StrCmp $9 0 0 done

  ; N1: remove the public name while keeping the verified file pinned.
  StrCpy $0 "$6\EduAgent\@DIST@.portable-migration.json"
  System::Call 'kernel32::CreateFileW(w r0, i 0x10080, i 3, p 0, i 3, i 0x00200000, p 0)p.r1 ?e'
  Pop $2
  StrCpy $R3 $1
  @{if} $R3 == -1
    StrCmp $2 2 rescan
    StrCmp $2 3 rescan
    StrCpy $9 $2
    Goto done
  @{endif}
  Call un.ReadEduAgentEntryAttributes
  StrCpy $9 $3
  StrCmp $9 0 0 close
  IntOp $2 $2 & 0x410
  @{if} $2 != 0
    StrCpy $9 13
    Goto close
  @{endif}
  System::Call 'kernel32::GetCurrentProcessId()i.r1'
  IntFmt $1 "%u" $1
  StrCpy $0 "@DIST@.portable-migration.revoking-$1.json"
  Call un.RenameEduAgentMigrationIntent
  StrCpy $9 $2
  StrCmp $9 0 0 close

rescan:
  ; N2: a claim published before checking the old name must now be visible.
  Call un.ScanEduAgentMigrationClaims
  StrCmp $R3 -1 finish
  StrCmp $9 0 removeRevoking
  StrCpy $0 "@DIST@.portable-migration.json"
  Call un.RenameEduAgentMigrationIntent
  StrCmp $2 0 close
  ; A new intent at the original name must survive a rollback.
  StrCmp $2 183 removeRevoking
  StrCmp $2 80 removeRevoking
  !insertmacro EduAgentRecordCleanupError $2
  Goto close
removeRevoking:
  System::Call 'kernel32::SetFileInformationByHandle(p r13, i 21, *i 0x13, i 4)i.r3 ?e'
  Pop $2
  @{if} $3 == 0
    @{if} $2 == 0
      StrCpy $2 13
    @{endif}
    !insertmacro EduAgentRecordCleanupError $2
    @{if} $9 == 0
      StrCpy $9 $2
    @{endif}
  @{endif}
close:
  System::Call 'kernel32::CloseHandle(p r13)'
finish:
  StrCmp $9 0 0 done
  StrCpy $R4 1
  Call un.ScanEduAgentMigrationClaims
  Call un.CleanEduAgentMigrationBackups
done:
  !insertmacro EduAgentRecordCleanupError $9
FunctionEnd

Function un.CleanEduAgentMigrationBackups
  StrCpy $0 "$6\EduAgent\@DIST@.portable-migration.invalid-*.json"
  Call un.FirstEduAgentMigrationEntry
invalidIntent:
  StrCmp $R1 "" invalidDone
  StrCpy $0 $R1 @INVALID_LENGTH@
  StrCmpS $0 "@DIST@.portable-migration.invalid-" 0 nextInvalid
  StrCpy $0 $R1 "" @INVALID_LENGTH@
  Call un.EduAgentMigrationNumber
  StrCmp $4 "" nextInvalid
  StrCpy $1 $0 1
  StrCmpS $1 "-" 0 nextInvalid
  StrCpy $1 $0 "" 37
  StrCmpS $1 ".json" 0 nextInvalid
  StrCpy $0 $0 36 1
  Call un.EduAgentMigrationUUID
  StrCmp $3 0 0 nextInvalid
  StrCpy $0 "$6\EduAgent\$R1"
  Call un.DeleteEduAgentMigrationFile
nextInvalid:
  Call un.NextEduAgentMigrationEntry
  Goto invalidIntent
invalidDone:
  !insertmacro EduAgentRecordCleanupError $2
  Call un.CloseEduAgentMigrationEnumeration
  StrCpy $0 "$6\EduAgent\@DIST@.portable-migration.revoking-*.json"
  Call un.FirstEduAgentMigrationEntry
revokingIntent:
  StrCmp $R1 "" revokingDone
  StrCpy $0 $R1 @REVOKING_LENGTH@
  StrCmpS $0 "@DIST@.portable-migration.revoking-" 0 nextRevoking
  StrCpy $0 $R1 "" @REVOKING_LENGTH@
  Call un.EduAgentMigrationNumber
  StrCmp $4 "" nextRevoking
  StrCmpS $0 ".json" 0 nextRevoking
  ; Pin the name before checking the PID so a new owner cannot replace it.
  StrCpy $0 "$6\EduAgent\$R1"
  !insertmacro EduAgentOpenEntry 0x10001
  @{if} $1 == -1
    @{if} $2 != 2
    @{andIf} $2 != 3
      !insertmacro EduAgentRecordCleanupError $2
    @{endif}
    Goto nextRevoking
  @{endif}
  Push $1
  Call un.EduAgentMigrationOwnerExited
  Pop $1
  @{if} $3 == 0
    Call un.DeletePinnedEduAgentMigrationFile
  @{else}
    !insertmacro EduAgentRecordCleanupError $3
  @{endif}
  System::Call 'kernel32::CloseHandle(p r1)'
nextRevoking:
  Call un.NextEduAgentMigrationEntry
  Goto revokingIntent
revokingDone:
  !insertmacro EduAgentRecordCleanupError $2
  Call un.CloseEduAgentMigrationEnumeration
FunctionEnd

; Read the bounded UTF-8 progress marker on a pinned regular-file handle.
; $0 is the path on input, the text (or empty on failure) on output.
Function un.ReadEduAgentImportProgress
  !insertmacro EduAgentOpenEntry 0x80000000
  StrCmp $1 -1 invalid
  Call un.ReadEduAgentEntryAttributes
  StrCmp $3 0 0 close
  IntOp $2 $2 & 0x410
  StrCmp $2 0 0 close
  System::Call 'kernel32::GetFileSize(p r1, *i .r5)i.r3'
  StrCmp $5 0 0 close
  IntCmp $3 0 close close 0
  IntCmp $3 4096 0 0 close
  System::Alloc 4096
  Pop $4
  StrCmp $4 0 close
  System::Call 'kernel32::ReadFile(p r1, p r4, i r3, *i .r5, p 0)i.r2'
  System::Call 'kernel32::CloseHandle(p r1)'
  StrCpy $0 ""
  StrCmp $2 0 freeBytes
  StrCmp $3 $5 0 freeBytes
  IntOp $2 @{NSIS_MAX_STRLEN} * 2
  System::Call 'kernel32::GlobalAlloc(i 0x40, p r2)p.r1'
  StrCmp $1 0 freeBytes
  IntOp $2 @{NSIS_MAX_STRLEN} - 1
  System::Call 'kernel32::MultiByteToWideChar(i 65001, i 8, p r4, i r5, p r1, i r2)i.r3'
  System::Call 'kernel32::lstrlenW(p r1)i.r2'
  @{if} $3 != 0
  @{andIf} $3 == $2
    System::Call '*$1(&w@{NSIS_MAX_STRLEN} .r0)'
  @{endif}
  System::Call 'kernel32::GlobalFree(p r1)'
freeBytes:
  System::Free $4
  Return
close:
  System::Call 'kernel32::CloseHandle(p r1)'
invalid:
  StrCpy $0 ""
FunctionEnd

; $8 is the pinned data parent. Return the physical standard data root in $R8.
Function un.GetEduAgentImportTarget
  IntOp $0 @{NSIS_MAX_STRLEN} * 2
  System::Alloc $0
  Pop $1
  StrCpy $2 8
  StrCmp $1 0 done
  System::Call 'kernel32::GetFinalPathNameByHandleW(p r8, p r1, i @{NSIS_MAX_STRLEN}, i 0)i.r3 ?e'
  Pop $2
  StrCmp $3 0 queryFailed
  StrCpy $2 206
  IntCmp $3 @{NSIS_MAX_STRLEN} free 0 free
  System::Call '*$1(&w@{NSIS_MAX_STRLEN} .r0)'
  StrCpy $2 13
  StrCpy $3 $0 8
  StrCmpS $3 '\\?\UNC\' unc
  StrCpy $3 $0 4
  StrCmpS $3 '\\?\' 0 free
  StrCpy $0 $0 "" 4
  StrCpy $3 $0 2 1
  StrCmpS $3 ':\' append free
unc:
  StrCpy $0 $0 "" 8
  StrCpy $0 "\\$0"
append:
  StrLen $3 $0
  IntOp $3 $3 + @DATA_LENGTH@
  StrCpy $2 206
  IntCmp $3 @{NSIS_MAX_STRLEN} free 0 free
  StrCpy $R8 "$0\@DIST@"
  StrCpy $2 0
  Goto free
queryFailed:
  StrCmp $2 0 0 free
  StrCpy $2 13
free:
  System::Free $1
done:
FunctionEnd

; Parse the complete compact marker before checking its owner PID.
; $R2 is 1 for the new per-distribution name, 0 for a legacy name.
; $3 returns 0 for a deletable stage, -1 for a different distribution or target.
Function un.CheckEduAgentImportProgress
  StrCpy $3 13
  StrCpy $1 '{"schemaVersion":1,"state":"copying","target":"'
  StrLen $2 $1
  StrCpy $4 $0 $2
  StrCmpS $4 $1 0 done
  StrCpy $0 $0 "" $2
  StrCpy $R9 ""
  ; Windows path strings may contain Unicode and escaped backslashes.
target:
  StrCpy $1 $0 1
  StrCmp $1 "" done
  StrCmpS $1 '"' distribution
  System::Call 'kernel32::CompareStringOrdinal(w r1, i 1, w " ", i 1, i 0)i.r2'
  IntCmp $2 2 0 done 0
  StrCpy $0 $0 "" 1
  StrCmpS $1 '\' 0 appendTarget
  StrCpy $1 $0 1
  StrCmpS $1 '\' 0 done
  StrCpy $0 $0 "" 1
appendTarget:
  StrLen $2 $R9
  IntOp $2 $2 + 1
  IntCmp $2 @{NSIS_MAX_STRLEN} done 0 done
  StrCpy $R9 "$R9$1"
  Goto target
distribution:
  StrCmp $R9 "" done
  StrCpy $1 '","distribution":"'
  StrLen $2 $1
  StrCpy $4 $0 $2
  StrCmpS $4 $1 0 done
  StrCpy $0 $0 "" $2
  StrCpy $R4 ""
readDistribution:
  StrCpy $1 $0 1
  StrCmp $1 "" done
  StrCmpS $1 '"' checkStage
  StrLen $2 $R4
  IntCmp $2 100 done 0 done
  System::Call 'kernel32::CompareStringOrdinal(w r1, i 1, w "a", i 1, i 0)i.r2'
  IntCmp $2 2 alpha digit alpha
alpha:
  System::Call 'kernel32::CompareStringOrdinal(w r1, i 1, w "z", i 1, i 0)i.r2'
  IntCmp $2 2 appendDistribution appendDistribution done
digit:
  @{if} $R4 != ""
    StrCmpS $1 "-" appendDistribution
  @{endif}
  Push $0
  StrCpy $0 $1
  Call un.EduAgentMigrationDigit
  Pop $0
  StrCmp $1 1 0 done
  StrCpy $1 $0 1
appendDistribution:
  StrCpy $R4 "$R4$1"
  StrCpy $0 $0 "" 1
  Goto readDistribution
checkStage:
  StrCmp $R4 "" done
  StrCpy $1 '","stage":"$R1","ownerPid":'
  StrLen $2 $1
  StrCpy $4 $0 $2
  StrCmpS $4 $1 0 done
  StrCpy $0 $0 "" $2
  Call un.EduAgentMigrationNumber
  StrCmp $4 "" invalid
  StrCpy $R5 $4
  StrCpy $1 $0 9
  StrCmpS $1 ',"total":' 0 invalid
  StrCpy $0 $0 "" 9
  Call un.EduAgentMigrationNumber
  StrCmp $4 "" invalid
  StrCpy $1 $0 9
  StrCmpS $1 ',"bytes":' 0 invalid
  StrCpy $0 $0 "" 9
  Call un.EduAgentMigrationNumber
  StrCmp $4 "" invalid
  StrCpy $1 $0 10
  StrCmpS $1 ',"copied":' 0 invalid
  StrCpy $0 $0 "" 10
  Call un.EduAgentMigrationNumber
  StrCmp $4 "" invalid
  StrCmpS $0 '}$\n' 0 invalid
  StrCmpS $R4 "@DIST@" checkTarget
  StrCmp $R2 0 0 invalid
foreign:
  StrCpy $3 -1
  Return
checkTarget:
  System::Call 'kernel32::CompareStringOrdinal(w r19, i -1, w r18, i -1, i 1)i.r2'
  StrCmp $2 0 invalid
  StrCmp $2 2 0 foreign
  StrCpy $4 $R5
  Call un.EduAgentMigrationOwnerExited
  Return
invalid:
  StrCpy $3 13
done:
FunctionEnd

Function un.CleanEduAgentImportStages
  Call un.GetEduAgentImportTarget
  @{if} $2 != 0
    !insertmacro EduAgentRecordCleanupError $2
    Return
  @{endif}
  StrCpy $0 "$6\EduAgent\.eduwork-import-*"
  Call un.FirstEduAgentMigrationEntry
entry:
  StrCmp $R1 "" done
  StrCpy $1 $R1 @STAGE_LENGTH@
  StrCpy $R2 1
  StrCpy $0 $R1 "" @STAGE_LENGTH@
  StrCmpS $1 ".eduwork-import-@DIST@-" checkSuffix
  StrCpy $R2 0
  StrCpy $0 $R1 "" 16
checkSuffix:
  StrLen $2 $0
  StrCmp $2 53 0 nextEntry
  StrCpy $R6 $0
  StrCpy $1 $0 1 16
  StrCmpS $1 "-" 0 nextEntry
  StrCpy $2 0
  @{while} $2 < 16
    StrCpy $0 $R6 1 $2
    Call un.EduAgentMigrationHex
    StrCmp $1 1 0 nextEntry
    IntOp $2 $2 + 1
  @{endWhile}
  StrCpy $0 $R6 "" 17
  Call un.EduAgentMigrationUUID
  StrCmp $3 0 0 nextEntry
  StrCpy $0 "$6\EduAgent\$R1"
  ; Pin the directory through the marker check and recursive deletion.
  !insertmacro EduAgentOpenEntry 0x10001
  StrCmp $1 -1 uncertain
  StrCpy $R3 $1
  Call un.ReadEduAgentEntryAttributes
  StrCmp $3 0 0 closeUncertain
  IntOp $2 $2 & 0x410
  StrCmp $2 16 0 closeUncertain
  StrCpy $0 "$6\EduAgent\$R1\.eduwork-import-progress.json"
  Call un.ReadEduAgentImportProgress
  Call un.CheckEduAgentImportProgress
  StrCmp $3 0 remove
  StrCmp $3 -1 closeStage
  !insertmacro EduAgentRecordCleanupError $3
  Goto closeStage
remove:
  StrCpy $EduAgentPinnedCleanupHandle $R3
  StrCpy $0 "$6\EduAgent\$R1"
  Call un.DeleteEduAgentTree
  Goto nextEntry
closeUncertain:
  !insertmacro EduAgentRecordCleanupError 13
closeStage:
  System::Call 'kernel32::CloseHandle(p r13)'
  Goto nextEntry
uncertain:
  !insertmacro EduAgentRecordCleanupError 13
nextEntry:
  Call un.NextEduAgentMigrationEntry
  Goto entry
done:
  !insertmacro EduAgentRecordCleanupError $2
  Call un.CloseEduAgentMigrationEnumeration
FunctionEnd
`.trim().replace(/@\{/g, '${')
    .replaceAll('@CLAIM_LENGTH@', `${distribution}.migration-`.length)
    .replaceAll('@CLAIM_SEPARATOR@', `${distribution}.migration-`.length + 36)
    .replaceAll('@CLAIM_PID@', `${distribution}.migration-`.length + 37)
    .replaceAll('@INVALID_LENGTH@', `${distribution}.portable-migration.invalid-`.length)
    .replaceAll('@REVOKING_LENGTH@', `${distribution}.portable-migration.revoking-`.length)
    .replaceAll('@STAGE_LENGTH@', `.eduwork-import-${distribution}-`.length)
    .replaceAll('@DATA_LENGTH@', `\\${distribution}`.length)
    .replaceAll('@DIST@', distribution)
}
