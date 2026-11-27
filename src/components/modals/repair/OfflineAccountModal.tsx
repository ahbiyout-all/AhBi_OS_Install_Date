
import React, { useState, useEffect } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface OfflineAccountModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  targetDrive: string;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

interface OfflineUser {
  name: string;
  rid: string;
}

const OfflineAccountModal: React.FC<OfflineAccountModalProps> = ({
  isOpen,
  lang,
  onClose,
  targetDrive,
  runSystemAction
}) => {
  const [users, setUsers] = useState<OfflineUser[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [newPassword, setNewPassword] = useState('');

  const fetchOfflineUsers = async () => {
    setIsFetching(true);
    const samPath = `${targetDrive}:\\Windows\\System32\\Config\\SAM`;
    
    // Script to load SAM and list users from the 'Names' subkey
    const psScript = `
      $samPath = "${samPath}"
      if (!(Test-Path $samPath)) { throw "SAM hive folder not found at $samPath" }
      
      try {
        & reg load HKLM\\OFFLINE_SAM "$samPath" | Out-Null
        $namesPath = "HKLM:\\OFFLINE_SAM\\SAM\\Domains\\Account\\Users\\Names"
        $users = Get-ChildItem $namesPath | Select-Object Name
        $results = foreach ($u in $users) {
          [PSCustomObject]@{
            name = $u.Name.Split('\\')[-1]
          }
        }
        $results | ConvertTo-Json
      } finally {
        & reg unload HKLM\\OFFLINE_SAM | Out-Null
      }
    `.trim();

    try {
      const res = await runSystemAction('accounts-fetch-offline', { cmd: { ps: psScript, cmd: `reg load HKLM\\OFFLINE_SAM "${samPath}" & reg query HKLM\\OFFLINE_SAM\\SAM\\Domains\\Account\\Users\\Names & reg unload HKLM\\OFFLINE_SAM` } }, 'FETCH_OFFLINE_USERS', true);
      if (res.success && res.output) {
        let parsed = JSON.parse(res.output);
        if (!Array.isArray(parsed)) parsed = [parsed];
        setUsers(parsed);
        if (parsed.length > 0) setSelectedUser(parsed[0].name);
      }
    } catch (e) {
      console.error("Failed to fetch offline users", e);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    if (isOpen) fetchOfflineUsers();
  }, [isOpen]);

  const handleAction = async (action: 'unlock' | 'password' | 'admin') => {
    if (!selectedUser) return;
    setIsProcessing(true);
    const samPath = `${targetDrive}:\\Windows\\System32\\Config\\SAM`;
    const softwarePath = `${targetDrive}:\\Windows\\System32\\Config\\SOFTWARE`;

    // Advanced offline repair using command line tools common in WinPE environments
    // We use 'net user' inside an offline image context if possible, or direct registry manipulation
    // Actually, 'net user' doesn't work on offline hives directly.
    // The most reliable way in WinPE for us is to use internal 'accounts-offline-repair' if it's powerful,
    // OR use 'reg' to modify the 'F' value in the user's RID key (bit 0x10 and 0x01).
    
    let desc = "";
    let payload = { 
        samPath, 
        softwarePath,
        username: selectedUser,
        action,
        newPassword: action === 'password' ? newPassword : ''
    };

    if (action === 'unlock') desc = lang === 'KO' ? `${selectedUser} 계정 잠금 해제/활성화` : `Unlock/Enable ${selectedUser}`;
    if (action === 'password') desc = lang === 'KO' ? `${selectedUser} 비밀번호 변경` : `Reset password for ${selectedUser}`;
    if (action === 'admin') desc = lang === 'KO' ? `${selectedUser} 관리자 권한 부여` : `Grant Admin to ${selectedUser}`;

    const res = await runSystemAction('accounts-offline-modify', payload, desc, false, true);
    
    if (res.success) {
      setNewPassword('');
    }
    setIsProcessing(false);
  };

  if (!isOpen) return null;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-rose-600 rounded-xl">
            <SYSTEM_ICONS.Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg">
              {lang === 'KO' ? '오프라인 계정 복구 (Advanced)' : 'Offline Account Recovery (Advanced)'}
            </h3>
            <p className="text-[11px] text-slate-400">
              {lang === 'KO' ? `${targetDrive}: 드라이브의 사용자 계정을 관리합니다.` : `Managing users on drive ${targetDrive}:.`}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-8 space-y-6">
        <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex gap-3 text-amber-200">
          <SYSTEM_ICONS.Warning className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed font-medium">
            {lang === 'KO' 
              ? '주의: 레지스트리(SAM)를 직접 수정합니다. 작업 전 대상 드라이브의 \Windows\System32\Config 폴더를 백업하는 것이 안전합니다.' 
              : 'Caution: Modifies SAM registry directly. We recommend backing up \Windows\System32\Config before proceeding.'}
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{lang === 'KO' ? '사용자 선택' : 'Select User'}</label>
            <button onClick={fetchOfflineUsers} className="text-[9px] text-blue-400 hover:underline flex items-center gap-1 font-black">
              <SYSTEM_ICONS.Refresh className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
              {lang === 'KO' ? '목록 갱신' : 'REFRESH LIST'}
            </button>
          </div>
          
          <div className="grid grid-cols-2 gap-3 max-h-40 overflow-y-auto p-1 custom-scrollbar">
            {users.map(u => (
              <button
                key={u.name}
                onClick={() => setSelectedUser(u.name)}
                className={`p-3 rounded-xl border text-[11px] font-bold transition-all text-left truncate ${
                  selectedUser === u.name 
                    ? 'border-blue-500 bg-blue-600/20 text-white shadow-lg' 
                    : 'border-white/5 bg-white/5 text-slate-400 hover:bg-white/10'
                }`}
              >
                {u.name}
              </button>
            ))}
            {users.length === 0 && !isFetching && (
              <div className="col-span-2 py-8 text-center text-slate-600 text-xs italic">
                {lang === 'KO' ? '사용자를 찾을 수 없습니다.' : 'No users found.'}
              </div>
            )}
          </div>
        </div>

        {selectedUser && (
          <div className="space-y-4 pt-4 border-t border-white/5 animate-in fade-in duration-500">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{lang === 'KO' ? '새 비밀번호 (선택 사항)' : 'New Password (Optional)'}</label>
              <input 
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={lang === 'KO' ? "비워두면 변경하지 않음" : "Leave empty if no change"}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white outline-none focus:border-rose-500 transition-all font-mono"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button 
                onClick={() => handleAction('unlock')}
                disabled={isProcessing}
                className="py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-black uppercase rounded-xl shadow-lg shadow-emerald-600/20 transition-all active:scale-95 disabled:opacity-50"
              >
                {lang === 'KO' ? '계정 활성/풀기' : 'Unlock / Enable'}
              </button>
              <button 
                onClick={() => handleAction('password')}
                disabled={isProcessing || !newPassword}
                className="py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[9px] font-black uppercase rounded-xl shadow-lg shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-50"
              >
                {lang === 'KO' ? '비번 강제 변경' : 'Reset PW'}
              </button>
              <button 
                onClick={() => handleAction('admin')}
                disabled={isProcessing}
                className="py-3 bg-amber-600 hover:bg-amber-500 text-white text-[9px] font-black uppercase rounded-xl shadow-lg shadow-amber-600/20 transition-all active:scale-95 disabled:opacity-50"
              >
                {lang === 'KO' ? '관리자 권한 부여' : 'Grant Admin'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="p-6 border-t border-white/5 bg-slate-800/30 shrink-0">
        <button 
          onClick={onClose}
          className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-black uppercase rounded-2xl transition-all"
        >
          {lang === 'KO' ? '닫기' : 'Close'}
        </button>
      </div>
    </div>
  );
};

export default OfflineAccountModal;
