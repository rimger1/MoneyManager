export interface LoginData {
  email: string;
  passwd: string;
}

export interface RegisterData extends LoginData {
  username: string;
  confirm: string;
}

export interface TokenUser {
  id: number;
  username: string;
  email: string;
}