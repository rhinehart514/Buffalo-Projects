import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../ui/Button';
import { cn } from '../../utils/cn';

interface HeaderProps {
  variant?: 'default' | 'minimal' | 'transparent';
  showNavigation?: boolean;
}

const Header: React.FC<HeaderProps> = ({ 
  variant = 'default', 
  showNavigation = true 
}) => {
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  const baseClasses = cn(
    'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
    {
      'bg-white/95 backdrop-blur-md border-b border-gray-200/50 shadow-sm': variant === 'default',
      'bg-transparent': variant === 'transparent',
      'bg-white border-b border-gray-200': variant === 'minimal',
    }
  );

  return (
    <motion.header
      className={baseClasses}
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-3 group">
            <motion.div
              className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center"
              whileHover={{ scale: 1.05, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              <svg 
                className="w-6 h-6 text-white" 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M13 10V3L4 14h7v7l9-11h-7z" 
                />
              </svg>
            </motion.div>
            
            <div className="hidden sm:block">
              <h1 className="text-xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors">
                Buffalo Projects
              </h1>
              <p className="text-xs text-gray-500 -mt-1">
                Official Platform
              </p>
            </div>
          </Link>

          {/* Navigation */}
          {showNavigation && (
            <nav className="hidden md:flex items-center space-x-1">
              <NavLink 
                to="/" 
                isActive={isActive('/')}
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5a2 2 0 012-2h4a2 2 0 012 2v0a2 2 0 01-2 2H10a2 2 0 01-2-2v0z" />
                  </svg>
                }
              >
                Workspace
              </NavLink>
              
              <NavLink 
                to="/projects" 
                isActive={isActive('/projects')}
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                }
              >
                Browse Projects
              </NavLink>
              
              <NavLink 
                to="/resources" 
                isActive={isActive('/resources')}
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                }
              >
                Resources
              </NavLink>
              
              <NavLink 
                to="/about" 
                isActive={isActive('/about')}
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                }
              >
                About
              </NavLink>
            </nav>
          )}

          {/* Actions */}
          <div className="flex items-center space-x-3">
            {/* Mobile menu toggle */}
            <div className="md:hidden">
              <Button variant="ghost" size="icon">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </Button>
            </div>

            {/* Desktop actions */}
            <div className="hidden sm:flex items-center space-x-3">
              <Button variant="outline" size="sm">
                Enter Code
              </Button>
              <Button variant="primary" size="sm">
                Start Project
              </Button>
            </div>
          </div>
        </div>
      </div>
    </motion.header>
  );
};

// Navigation Link Component
interface NavLinkProps {
  to: string;
  isActive: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

const NavLink: React.FC<NavLinkProps> = ({ to, isActive, icon, children }) => {
  return (
    <Link to={to} className="relative group">
      <motion.div
        className={cn(
          'flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200',
          {
            'text-blue-600 bg-blue-50': isActive,
            'text-gray-600 hover:text-blue-600 hover:bg-blue-50/50': !isActive,
          }
        )}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
      >
        {icon && (
          <span className={cn(
            'transition-colors',
            isActive ? 'text-blue-600' : 'text-gray-400 group-hover:text-blue-500'
          )}>
            {icon}
          </span>
        )}
        <span>{children}</span>
      </motion.div>

      {/* Active indicator */}
      {isActive && (
        <motion.div
          className="absolute bottom-0 left-1/2 w-1 h-1 bg-blue-600 rounded-full"
          layoutId="activeIndicator"
          initial={false}
          style={{ x: '-50%' }}
        />
      )}
    </Link>
  );
};

export default Header;