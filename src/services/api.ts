import Taro from '@tarojs/taro';

const isH5 = process.env.TARO_ENV === 'h5';
const BASE_URL = isH5 ? '/api' : 'http://localhost:3001/api';

class ApiClient {
  private token: string = '';

  setToken(token: string) {
    this.token = token;
    Taro.setStorageSync('auth_token', token);
  }

  getToken(): string {
    if (!this.token) {
      this.token = Taro.getStorageSync('auth_token') || '';
    }
    return this.token;
  }

  async request<T>(options: {
    url: string;
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    data?: any;
    header?: Record<string, string>;
  }): Promise<T> {
    const { url, method = 'GET', data, header = {} } = options;

    const token = this.getToken();
    if (token) {
      header['Authorization'] = `Bearer ${token}`;
    }
    header['Content-Type'] = 'application/json';

    try {
      const res = await Taro.request({
        url: `${BASE_URL}${url}`,
        method,
        data,
        header
      });

      if (res.statusCode === 401) {
        this.setToken('');
        Taro.showToast({ title: '请重新登录', icon: 'none' });
        throw new Error('Unauthorized');
      }

      if (res.statusCode >= 400) {
        const msg = res.data?.error || res.data?.message || '请求失败';
        throw new Error(msg);
      }

      const body = res.data;
      if (body && body.code === 0 && body.data !== undefined) {
        return body.data as T;
      }
      return body as T;
    } catch (error: any) {
      if (error.message === 'Unauthorized') {
        throw error;
      }
      console.error(`[API] ${method} ${url} failed:`, error.message);
      throw error;
    }
  }

  get<T>(url: string, data?: any) {
    return this.request<T>({ url, method: 'GET', data });
  }

  post<T>(url: string, data?: any) {
    return this.request<T>({ url, method: 'POST', data });
  }

  put<T>(url: string, data?: any) {
    return this.request<T>({ url, method: 'PUT', data });
  }

  delete<T>(url: string, data?: any) {
    return this.request<T>({ url, method: 'DELETE', data });
  }
}

export const api = new ApiClient();
