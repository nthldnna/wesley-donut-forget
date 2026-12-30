; Wesley's own installer: three picture pages (hello, moving in, home) and a desktop shortcut tick box.
; Pictures live in build/installer; each comes in four sizes so it stays sharp on 100 to 200 % screens.
!macro customHeader
  ManifestDPIAware true
  AutoCloseWindow true
  ShowInstDetails nevershow
  BrandingText " "
!macroend

; Always just for the person installing it, so there is nothing to ask.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!ifndef BUILD_UNINSTALLER
Var wantShortcut
Var wantOpen
Var wTick
Var wPage
Var wPicture
Var wBitmap
Var wFont
Var wLang
Var wSize

!macro wText _VAR _EN _TH
  ${If} $wLang == "th"
    StrCpy ${_VAR} "${_TH}"
  ${Else}
    StrCpy ${_VAR} "${_EN}"
  ${EndIf}
!macroend

!macro customInit
  InitPluginsDir
  StrCpy $wLang "en"
  ${If} $LANGUAGE == 1054
    StrCpy $wLang "th"
  ${EndIf}
  ; Remember last time's choice; ticked the first time.
  ReadRegStr $wantShortcut HKCU "${INSTALL_REGISTRY_KEY}" DesktopShortcut
  ${If} $wantShortcut != "0"
    StrCpy $wantShortcut "1"
  ${EndIf}
  StrCpy $wantOpen "1"
  StrCpy $wBitmap ""
!macroend

; Kept in one macro because electron-builder reads this file before its own helpers are loaded.
!macro wFunctions
; Fills a page with one of the pictures. In: $R8 = picture name, $wPage = the page.
Function wPaint
  ${If} $wBitmap != ""
    System::Call "gdi32::DeleteObject(p $wBitmap)"
  ${EndIf}
  System::Call "*(i, i, i, i) p .r0"
  System::Call "user32::GetClientRect(p $wPage, p r0)"
  System::Call "*$0(i, i, i .r1, i .r2)"
  System::Free $0
  ${If} $1 <= 540
    StrCpy $wSize 100
  ${ElseIf} $1 <= 680
    StrCpy $wSize 125
  ${ElseIf} $1 <= 800
    StrCpy $wSize 150
  ${Else}
    StrCpy $wSize 200
  ${EndIf}
  SetOutPath $PLUGINSDIR
  File /nonfatal "${BUILD_RESOURCES_DIR}\installer\*-*-*.bmp"
  SetOutPath $INSTDIR
  System::Call "user32::LoadImage(p 0, t '$PLUGINSDIR\$R8-$wLang-$wSize.bmp', i 0, i r1, i r2, i 0x10) p .s"
  Pop $wBitmap
  SendMessage $wPicture 0x0172 0 $wBitmap
  ; Behind everything else, and never drawing over it.
  ${NSD_AddStyle} $wPicture 0x04000000
  System::Call "user32::SetWindowPos(p $wPicture, p 1, i 0, i 0, i 0, i 0, i 0x13)"
FunctionEnd

; The window around the page, in the app's cream, with one friendly button.
Function wFrame
  SetCtlColors $HWNDPARENT "" "FDFCF7"
  CreateFont $wFont "Leelawadee UI" 10 400
  GetDlgItem $0 $HWNDPARENT 3
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1028
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1256
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1035
  ShowWindow $0 0
FunctionEnd

Function wTickBox ; in: $R9 = words, $R7 = ticked
  ${NSD_CreateCheckbox} 46.5% 68% 51% 11% "$R9"
  Pop $wTick
  SetCtlColors $wTick "22344F" "FDFCF7"
  SendMessage $wTick 0x0030 $wFont 1
  ${If} $R7 == "1"
    ${NSD_Check} $wTick
  ${EndIf}
FunctionEnd

Function wNewPage
  nsDialogs::Create 1044
  Pop $wPage
  SetCtlColors $wPage "" "FDFCF7"
  ${NSD_CreateBitmap} 0 0 100% 100% ""
  Pop $wPicture
FunctionEnd

Function wButton ; in: $R9 = words on the main button
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:$R9"
  ${NSD_SetFocus} $0
FunctionEnd

; ---------- 1. hello ----------
Function wHello
  ; An update has nothing to ask: straight to moving in.
  ${If} ${isUpdated}
    Abort
  ${EndIf}
  Call wFrame
  Call wNewPage
  !insertmacro wText $R9 "Put a shortcut on my desktop" "วางทางลัดไว้บนเดสก์ท็อป"
  StrCpy $R7 $wantShortcut
  Call wTickBox
  StrCpy $R8 "hello"
  Call wPaint
  !insertmacro wText $R9 "Install" "ติดตั้ง"
  Call wButton
  nsDialogs::Show
FunctionEnd
Function wHelloDone
  ${NSD_GetState} $wTick $wantShortcut
FunctionEnd

; ---------- 2. moving in ----------
Function wWork
  Call wFrame
  ; Nothing to press and no strip on top while he moves in.
  GetDlgItem $0 $HWNDPARENT 1
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 2
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1034
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1036
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1037
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1038
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1039
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1046
  ShowWindow $0 0
  FindWindow $wPage "#32770" "" $HWNDPARENT
  ; Stretch the progress page over the whole window, above the buttons.
  GetDlgItem $3 $HWNDPARENT 1044
  System::Call "*(i, i, i, i) p .r0"
  System::Call "user32::GetWindowRect(p r3, p r0)"
  System::Call "user32::MapWindowPoints(p 0, p $HWNDPARENT, p r0, i 2)"
  System::Call "*$0(i .r4, i .r5, i .r6, i .r7)"
  System::Free $0
  IntOp $6 $6 - $4
  IntOp $7 $7 - $5
  System::Call "user32::SetWindowPos(p $wPage, p 0, i r4, i r5, i r6, i r7, i 0x40)"
  SetCtlColors $wPage "" "FDFCF7"
  GetDlgItem $0 $wPage 1027
  ShowWindow $0 0
  GetDlgItem $0 $wPage 1016
  ShowWindow $0 0
  GetDlgItem $0 $wPage 1006
  ShowWindow $0 0
  ; Picture at the back, bar in front of it.
  System::Call "user32::CreateWindowEx(i 0, t 'STATIC', t '', i 0x5400000E, i 0, i 0, i r6, i r7, p $wPage, p 0, p 0, p 0) p .s"
  Pop $wPicture
  StrCpy $R8 "work"
  Push $6
  Push $7
  Call wPaint
  Pop $7
  Pop $6
  System::Call "user32::SetWindowPos(p $wPicture, p 1, i 0, i 0, i r6, i r7, i 0x40)"
  GetDlgItem $1 $wPage 1004
  IntOp $2 $6 * 465
  IntOp $2 $2 / 1000
  IntOp $3 $7 * 69
  IntOp $3 $3 / 100
  IntOp $4 $6 * 48
  IntOp $4 $4 / 100
  IntOp $5 $7 * 45
  IntOp $5 $5 / 1000
  System::Call "uxtheme::SetWindowTheme(p r1, w ' ', w ' ')"
  System::Call "user32::SetWindowLong(p r1, i -20, i 0)"
  System::Call "user32::SetWindowPos(p r1, p 0, i r2, i r3, i r4, i r5, i 0x60)"
  SendMessage $1 0x0409 0 0x003A32C0
  SendMessage $1 0x2001 0 0x00DAD3FF
FunctionEnd

; ---------- 3. home ----------
Function wHome
  ${If} ${isUpdated}
    HideWindow
    ${If} ${isForceRun}
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "--updated"
    ${EndIf}
    Abort
  ${EndIf}
  Call wFrame
  Call wNewPage
  !insertmacro wText $R9 "Open Wesley Donut Forget now" "เปิดเวสลีย์ช่วยจำเลย"
  StrCpy $R7 $wantOpen
  Call wTickBox
  StrCpy $R8 "done"
  Call wPaint
  GetDlgItem $0 $HWNDPARENT 2
  ShowWindow $0 0
  GetDlgItem $0 $HWNDPARENT 1
  ShowWindow $0 5
  !insertmacro wText $R9 "Finish" "เสร็จสิ้น"
  Call wButton
  nsDialogs::Show
FunctionEnd
Function wHomeDone
  ${NSD_GetState} $wTick $wantOpen
  ${If} $wantOpen == "1"
    HideWindow
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" ""
  ${EndIf}
FunctionEnd

!macroend

!macro customWelcomePage
  !insertmacro wFunctions
  Page custom wHello wHelloDone
!macroend
!macro customPageAfterChangeDir
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW wWork
!macroend
!macro customFinishPage
  Page custom wHome wHomeDone
!macroend

!macro customInstall
  ; An update leaves the desktop exactly as the person has it.
  ${IfNot} ${isUpdated}
  WriteRegStr HKCU "${INSTALL_REGISTRY_KEY}" DesktopShortcut "$wantShortcut"
  ${If} $wantShortcut == "1"
    CreateShortCut "$DESKTOP\${SHORTCUT_NAME}.lnk" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "$DESKTOP\${SHORTCUT_NAME}.lnk" "${APP_ID}"
  ${Else}
    Delete "$DESKTOP\${SHORTCUT_NAME}.lnk"
    ClearErrors
  ${EndIf}
  ${EndIf}
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
!macroend
!endif

!macro customUnInstall
  ; An update keeps the shortcut; only a real goodbye removes it.
  ${IfNot} ${isUpdated}
    WinShell::UninstShortcut "$DESKTOP\${SHORTCUT_NAME}.lnk"
    Delete "$DESKTOP\${SHORTCUT_NAME}.lnk"
    ClearErrors
  ${EndIf}
!macroend
