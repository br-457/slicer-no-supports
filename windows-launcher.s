/* Windows x64 launcher: extracts its embedded UI to a unique temporary HTML
   file and opens that file in the user's default browser. No networking. */
.intel_syntax noprefix
.text
.global image_start, entry, imports, imports_end, iat_start, iat_end
image_start:
entry:
    sub rsp, 88
    mov ecx, 260
    lea rdx, [rip+tempdir]
    call [rip+iat_GetTempPathW]
    test eax, eax
    jz error
    cmp eax, 260
    jae error
    lea rcx, [rip+tempdir]
    lea rdx, [rip+prefix]
    xor r8d, r8d
    lea r9, [rip+tempfile]
    call [rip+iat_GetTempFileNameW]
    test eax, eax
    jz error
    lea r10, [rip+tempfile]
    lea r11, [rip+htmlfile]
copy_name:
    mov ax, [r10]
    test ax, ax
    jz append_name
    mov [r11], ax
    add r10, 2
    add r11, 2
    jmp copy_name
append_name:
    mov word ptr [r11], 46
    mov word ptr [r11+2], 104
    mov word ptr [r11+4], 116
    mov word ptr [r11+6], 109
    mov word ptr [r11+8], 108
    mov word ptr [r11+10], 0
    lea rcx, [rip+tempfile]
    call [rip+iat_DeleteFileW]
    lea rcx, [rip+htmlfile]
    mov edx, 0x40000000
    xor r8d, r8d
    xor r9d, r9d
    mov qword ptr [rsp+32], 1
    mov qword ptr [rsp+40], 128
    mov qword ptr [rsp+48], 0
    call [rip+iat_CreateFileW]
    cmp rax, -1
    je error
    mov [rip+handle], rax
    mov rcx, rax
    lea rdx, [rip+html_start]
    mov r8d, html_end-html_start
    lea r9, [rip+bytes_written]
    mov qword ptr [rsp+32], 0
    call [rip+iat_WriteFile]
    mov [rip+write_ok], eax
    mov rcx, [rip+handle]
    call [rip+iat_CloseHandle]
    cmp dword ptr [rip+write_ok], 0
    je error
    cmp dword ptr [rip+bytes_written], html_end-html_start
    jne error
    xor ecx, ecx
    lea rdx, [rip+verb_open]
    lea r8, [rip+htmlfile]
    xor r9d, r9d
    mov qword ptr [rsp+32], 0
    mov qword ptr [rsp+40], 1
    call [rip+iat_ShellExecuteW]
    cmp rax, 32
    jbe error
    xor ecx, ecx
    call [rip+iat_ExitProcess]
error:
    xor ecx, ecx
    lea rdx, [rip+error_message]
    lea r8, [rip+app_title]
    mov r9d, 16
    call [rip+iat_MessageBoxW]
    mov ecx, 1
    call [rip+iat_ExitProcess]
    int3
/* Everything after this offset is mapped read/write and not executable. */
.org 4096
.align 8
.macro rva label
    .long \label-image_start+0x1000
.endm
.macro thunk label
    .quad \label-image_start+0x1000
.endm
imports:
    rva ilt_kernel
    .long 0,0
    rva dll_kernel
    rva iat_kernel
    rva ilt_shell
    .long 0,0
    rva dll_shell
    rva iat_shell
    rva ilt_user
    .long 0,0
    rva dll_user
    rva iat_user
    .long 0,0,0,0,0
imports_end:
.align 8
ilt_kernel:
    thunk hint_GetTempPathW
    thunk hint_GetTempFileNameW
    thunk hint_DeleteFileW
    thunk hint_CreateFileW
    thunk hint_WriteFile
    thunk hint_CloseHandle
    thunk hint_ExitProcess
    .quad 0
ilt_shell:
    thunk hint_ShellExecuteW
    .quad 0
ilt_user:
    thunk hint_MessageBoxW
    .quad 0
iat_start:
iat_kernel:
iat_GetTempPathW: thunk hint_GetTempPathW
iat_GetTempFileNameW: thunk hint_GetTempFileNameW
iat_DeleteFileW: thunk hint_DeleteFileW
iat_CreateFileW: thunk hint_CreateFileW
iat_WriteFile: thunk hint_WriteFile
iat_CloseHandle: thunk hint_CloseHandle
iat_ExitProcess: thunk hint_ExitProcess
    .quad 0
iat_shell:
iat_ShellExecuteW: thunk hint_ShellExecuteW
    .quad 0
iat_user:
iat_MessageBoxW: thunk hint_MessageBoxW
    .quad 0
iat_end:
dll_kernel: .asciz "KERNEL32.dll"
dll_shell: .asciz "SHELL32.dll"
dll_user: .asciz "USER32.dll"
.macro hint name
    .align 2
hint_\name:
    .short 0
    .asciz "\name"
.endm
hint GetTempPathW
hint GetTempFileNameW
hint DeleteFileW
hint CreateFileW
hint WriteFile
hint CloseHandle
hint ExitProcess
hint ShellExecuteW
hint MessageBoxW
.align 8
handle: .quad 0
bytes_written: .long 0
write_ok: .long 0
prefix: .short 'S','N','S',0
verb_open: .short 'o','p','e','n',0
app_title: .short 's','l','i','c','e','r','-','n','o','-','s','u','p','p','o','r','t','s',0
error_message: .short 'C','o','u','l','d',' ','n','o','t',' ','o','p','e','n',' ','t','h','e',' ','s','l','i','c','e','r',' ','i','n',' ','y','o','u','r',' ','b','r','o','w','s','e','r','.',0
tempdir: .space 520
tempfile: .space 520
htmlfile: .space 540
html_start:
    .incbin "slicer-no-supports.html"
html_end:
