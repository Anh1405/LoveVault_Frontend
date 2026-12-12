// src/utils/momoVietQr.ts
import { Platform } from 'react-native';
import jsQR from 'jsqr';
export interface ParsedQrRecipient {
    bankBin: string;      // '971025' là mã BIN chuẩn VietQR của ví MoMo
    accountNo: string;    // SĐT MoMo hoặc số tài khoản nhận quỹ
    accountName: string;  // Tên chủ quỹ viết hoa không dấu
}

const removeVietnameseTones = (str: string): string =>
    str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const parseTlv = (raw: string): Record<string, string> => {
    const map: Record<string, string> = {};
    let i = 0;
    while (i + 4 <= raw.length) {
        const tag = raw.slice(i, i + 2);
        const len = Number(raw.slice(i + 2, i + 4));
        if (Number.isNaN(len) || len <= 0 || i + 4 + len > raw.length) break;
        map[tag] = raw.slice(i + 4, i + 4 + len);
        i += 4 + len;
    }
    return map;
};

export const parseMomoOrBankQrPayload = (payload: string): ParsedQrRecipient | null => {
    const clean = (payload || '').trim();
    if (!clean) return null;

    // Chuẩn QR cá nhân nội bộ MoMo: "2|99|0901234567|NGUYEN VAN A|..."
    if (clean.startsWith('2|99|')) {
        const parts = clean.split('|');
        const phone = (parts[2] || '').trim();
        const name = removeVietnameseTones(parts[3] || '').toUpperCase();
        if (phone) {
            return { bankBin: '971025', accountNo: phone, accountName: name };
        }
    }

    // Chuẩn VietQR / EMVCo: "000201..."
    if (clean.startsWith('000201')) {
        const root = parseTlv(clean);
        const merchantName = removeVietnameseTones(root['59'] || '').toUpperCase();

        for (let tagNum = 26; tagNum <= 51; tagNum++) {
            const tagKey = String(tagNum).padStart(2, '0');
            const block = root[tagKey];
            if (!block) continue;

            const sub = parseTlv(block);
            if (sub['00'] === 'A000000727' && sub['01']) {
                const beneficiary = parseTlv(sub['01']);
                const bin = beneficiary['00'] || '971025';
                const acc = beneficiary['01'] || '';
                if (acc) {
                    return { bankBin: bin, accountNo: acc, accountName: merchantName };
                }
            }
        }
    }

    return null;
};

export const decodeQrImageOnWeb = async (imageUri: string): Promise<ParsedQrRecipient | null> => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;

    return new Promise((resolve) => {
        const img = new window.Image();
        img.crossOrigin = 'anonymous';
        img.onload = async () => {
            try {
                // 1. Ưu tiên dùng BarcodeDetector có sẵn (Chrome / Edge / Android)
                if ('BarcodeDetector' in window) {
                    const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
                    const codes = await detector.detect(img);
                    if (codes?.[0]?.rawValue) {
                        resolve(parseMomoOrBankQrPayload(codes[0].rawValue));
                        return;
                    }
                }

                // 2. Fallback bằng jsQR cho Safari iOS & Firefox
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth || img.width;
                canvas.height = img.naturalHeight || img.height;
                const ctx = canvas.getContext('2d');
                if (ctx && canvas.width > 0 && canvas.height > 0) {
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const code = jsQR(imageData.data, canvas.width, canvas.height);
                    if (code?.data) {
                        resolve(parseMomoOrBankQrPayload(code.data));
                        return;
                    }
                }
            } catch {
                // Bỏ qua nếu ảnh lỗi
            }
            resolve(null);
        };
        img.onerror = () => resolve(null);
        img.src = imageUri;
    });
};

export const buildDynamicMomoQrUrl = (params: {
    bankBin?: string;
    accountNo: string;
    accountName?: string;
    amount: number;
    note?: string;
}): string => {
    const bin = (params.bankBin || '971025').trim();
    const acc = encodeURIComponent(params.accountNo.trim());
    const safeAmount = Math.max(0, Math.round(Number(params.amount) || 0));
    const safeNote = encodeURIComponent(
        removeVietnameseTones(params.note || 'Gop quy chung').slice(0, 50),
    );
    const safeName = encodeURIComponent(
        removeVietnameseTones(params.accountName || '').toUpperCase(),
    );

    return `https://img.vietqr.io/image/${bin}-${acc}-compact2.png?amount=${safeAmount}&addInfo=${safeNote}&accountName=${safeName}`;
};