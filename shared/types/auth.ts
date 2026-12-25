export type AppRole =
  | 'visitor'
  | 'individual_user'
  | 'business_supplier'
  | 'analyst'
  | 'reviewer'
  | 'administrator';

export const ALL_ROLES: AppRole[] = [
  'visitor',
  'individual_user',
  'business_supplier',
  'analyst',
  'reviewer',
  'administrator',
];

export const ROLE_LABELS: Record<AppRole, string> = {
  visitor: 'Visitor',
  individual_user: 'Individual User',
  business_supplier: 'Business / Supplier',
  analyst: 'Analyst',
  reviewer: 'Reviewer',
  administrator: 'Administrator',
};

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  hasPassword: boolean;
  fullName: string;
  phone: string;
  photoUrl: string;
  companyName: string;
  businessCategory: string;
  role: AppRole;
  mfaEnabled: boolean;
  deletionRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface ConnectedProvider {
  provider: string;
  provider_email: string;
  connected_at: string;
}

export interface AuthConfig {
  googleConfigured: boolean;
  smtpConfigured: boolean;
  needsInitialAdmin: boolean;
  adminPasscodeRequired: boolean;
  googleRedirectUri: string;
  zeroCostMode: boolean;
}
