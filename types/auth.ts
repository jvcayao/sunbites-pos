export interface Branch {
  id: number;
  name: string;
  slug: string;
}

export interface AuthUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  roles: string[];
  branches: Branch[];
}

export interface ApiError {
  /** Some 422s send only `errors`, e.g. the subscription range and payment range add. */
  message?: string;
  errors?: Record<string, string[]>;
  /** HTTP status of the response this came from. Optional and additive — see note below. */
  status?: number;
}
