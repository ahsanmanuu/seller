import { z } from 'zod';

export const merchantLoginSchema = z.object({
  email: z.string().trim().email('Invalid email address format'),
  password: z.string().min(6, 'Password must be at least 6 characters')
});

export const merchantRegisterSchema = z.object({
  email: z.string().trim().email('Invalid email address format'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().optional(),
  confirm_password: z.string().optional(),
  mobile: z.string().trim().min(10, 'A valid 10-digit mobile number is required'),
  phone: z.string().trim().optional(),
  storeName: z.string().trim().min(2, 'Store name must be at least 2 characters').optional(),
  store_name: z.string().trim().optional(),
  brandName: z.string().trim().optional(),
  fullName: z.string().trim().optional(),
  agreementAccepted: z.union([z.boolean(), z.string()]).transform(v => v === true || v === 'true'),
  agreement_accepted: z.union([z.boolean(), z.string()]).optional().transform(v => v === true || v === 'true')
}).refine(data => {
  const conf = data.confirmPassword || data.confirm_password;
  return !conf || conf === data.password;
}, {
  message: 'Password and Confirm Password do not match',
  path: ['confirmPassword']
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().optional(),
  mobile: z.string().trim().optional(),
  phone: z.string().trim().optional()
}).refine(data => Boolean(data.email || data.mobile || data.phone), {
  message: 'Either email or mobile number must be provided'
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(6, 'Confirm password must be at least 6 characters')
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

