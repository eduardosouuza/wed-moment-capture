# PowerShell · read-supabase-cli-session.ps1 · existing CLI session adapter · Windows · PowerShell/.NET
# Used only as a private child-process pipe by apply-auth-email-designs.mjs.
# Never run directly: the output is a credential intended for the parent process.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class LumeSupabaseSession {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  private struct Credential {
    public uint Flags; public uint Type; public IntPtr TargetName; public IntPtr Comment;
    public long LastWritten; public uint CredentialBlobSize; public IntPtr CredentialBlob;
    public uint Persist; public uint AttributeCount; public IntPtr Attributes;
    public IntPtr TargetAlias; public IntPtr UserName;
  }
  [DllImport("advapi32.dll", EntryPoint = "CredReadW", CharSet = CharSet.Unicode, SetLastError = true)]
  private static extern bool CredRead(string target, uint type, uint flags, out IntPtr credential);
  [DllImport("advapi32.dll")] private static extern void CredFree(IntPtr credential);
  public static string ReadExistingSession() {
    foreach (var target in new[] { "Supabase CLI:supabase", "Supabase CLI:access-token" }) {
      IntPtr pointer;
      if (!CredRead(target, 1, 0, out pointer)) continue;
      try {
        var credential = (Credential)Marshal.PtrToStructure(pointer, typeof(Credential));
        var bytes = new byte[credential.CredentialBlobSize];
        Marshal.Copy(credential.CredentialBlob, bytes, 0, bytes.Length);
        return Encoding.UTF8.GetString(bytes).TrimEnd('\0');
      } finally { CredFree(pointer); }
    }
    throw new InvalidOperationException("Existing Supabase CLI session not found.");
  }
}
'@
[Console]::Write([LumeSupabaseSession]::ReadExistingSession())
