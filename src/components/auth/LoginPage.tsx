import React from 'react';
import { EnterpriseLandingLoginPage } from '../landing/EnterpriseLandingLoginPage';
import { UserRole } from '../../types/logistics';

interface LoginPageProps {
  onNavigate: (route: string) => void;
  onSuccessLogin?: (role: UserRole) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onNavigate,
  onSuccessLogin
}) => {
  return (
    <EnterpriseLandingLoginPage
      onNavigate={onNavigate}
      onSuccessLogin={onSuccessLogin}
    />
  );
};
