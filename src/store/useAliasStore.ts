import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { api } from '../services/api';
import { useAuthStore } from './useAuthStore';
import { useSettingsStore } from './useSettingsStore';

interface AliasState {
    ownerId: string | null;
    aliases: Record<string, string>;
    load: () => Promise<void>;
    save: (patch: Record<string, string>) => Promise<void>;
}

export const useAliasStore = create<AliasState>((set) => {
    const sync = async (request: () => Promise<{ data: any }>) => {
        const ownerId = useAuthStore.getState().user?.id;
        if (!ownerId) return;
        const res = await request();
        // đổi tài khoản giữa chừng thì bỏ kết quả cũ
        if (useAuthStore.getState().user?.id === ownerId) set({ ownerId, aliases: res.data ?? {} });
    };
    return {
        ownerId: null,
        aliases: {},
        load: () => sync(() => api.get('/api/v1/users/me/aliases')),
        save: (aliases) => sync(() => api.put('/api/v1/users/me/aliases', { aliases })),
    };
});

export function useProfiles() {
    const userId = useAuthStore((s) => s.user?.id);
    const my = useSettingsStore((s) => s.myProfile);
    const partner = useSettingsStore((s) => s.partnerProfile);
    const { ownerId, aliases, load } = useAliasStore();

    useEffect(() => {
        if (userId) load().catch(() => null);
    }, [userId, load]);

    return useMemo(() => {
        const apply = (p: typeof my, uid?: string | null) => {
            const alias = ownerId === userId && uid ? aliases[uid] : undefined;
            return alias ? { ...p, nickname: alias } : p;
        };
        return { myProfile: apply(my, userId), partnerProfile: apply(partner, partner.userId) };
    }, [my, partner, userId, ownerId, aliases]);
}