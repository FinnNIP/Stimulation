import { getCachedDriveAccessToken } from './firebase';

export interface DriveFileSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export async function listValleyDriveFiles(): Promise<DriveFileSummary[]> {
  const token = getCachedDriveAccessToken();
  if (!token) {
    throw new Error('Vui lòng đăng nhập lại bằng Google để cấp quyền Google Drive.');
  }

  const query = encodeURIComponent("name contains 'ThungLungNangXanh' and trashed = false");
  const fields = encodeURIComponent('files(id,name,modifiedTime,webViewLink)');
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=${fields}&orderBy=modifiedTime desc&pageSize=10`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Không thể đọc danh sách tệp Google Drive (${res.status}): ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  return data.files || [];
}

export async function uploadJsonToDrive(fileName: string, payload: unknown): Promise<DriveFileSummary> {
  const token = getCachedDriveAccessToken();
  if (!token) {
    throw new Error('Vui lòng đăng nhập lại bằng Google để lưu lên Google Drive.');
  }

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append(
    'file',
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  );

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Lỗi tải tệp lên Google Drive (${res.status}): ${errText.slice(0, 120)}`);
  }

  return await res.json();
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  const token = getCachedDriveAccessToken();
  if (!token) {
    throw new Error('Vui lòng đăng nhập lại bằng Google để xóa tệp Drive.');
  }

  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Không thể xóa tệp khỏi Google Drive (${res.status}).`);
  }
}
