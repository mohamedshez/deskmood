; Always install for the current user only. Without this the installer asks
; "for everyone or just me", and "everyone" would need administrator rights.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend
