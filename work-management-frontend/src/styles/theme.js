import { createTheme } from '@mui/material/styles';

const theme = createTheme({
    palette: {
        primary: {
            main: '#2563eb',
            light: '#3b82f6',
            dark: '#1d4ed8',
            contrastText: '#ffffff',
        },
        secondary: {
            main: '#7c3aed',
        },
        success: { main: '#10b981' },
        warning: { main: '#f59e0b' },
        error: { main: '#ef4444' },
        info: { main: '#06b6d4' },
        background: {
            default: '#f8fafc',
            paper: '#ffffff',
        },
        text: {
            primary: '#0f172a',
            secondary: '#64748b',
            disabled: '#94a3b8',
        },
        divider: '#e2e8f0',
    },
    typography: {
        fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        h1: { fontWeight: 700, fontSize: '2rem' },
        h2: { fontWeight: 700, fontSize: '1.75rem' },
        h3: { fontWeight: 600, fontSize: '1.5rem' },
        h4: { fontWeight: 700, fontSize: '1.5rem' },
        h5: { fontWeight: 600, fontSize: '1.25rem' },
        h6: { fontWeight: 600, fontSize: '1.125rem' },
        body1: { fontSize: '0.9375rem', lineHeight: 1.6 },
        body2: { fontSize: '0.875rem', lineHeight: 1.6 },
        button: { textTransform: 'none', fontWeight: 600, fontSize: '0.875rem' },
        caption: { fontSize: '0.75rem' },
    },
    shape: { borderRadius: 10 },
    shadows: [
        'none',
        '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
        '0 1px 3px 0 rgba(15, 23, 42, 0.08)',
        '0 4px 8px -2px rgba(15, 23, 42, 0.08)',
        '0 8px 16px -4px rgba(15, 23, 42, 0.1)',
        '0 12px 24px -6px rgba(15, 23, 42, 0.12)',
        '0 16px 32px -8px rgba(15, 23, 42, 0.14)',
        ...Array(18).fill('0 16px 32px -8px rgba(15, 23, 42, 0.14)'),
    ],
    components: {
        MuiCssBaseline: {
            styleOverrides: {
                body: {
                    backgroundColor: '#f8fafc',
                    color: '#0f172a',
                    fontFamily: '"Inter", sans-serif',
                    WebkitFontSmoothing: 'antialiased',
                },
                '*::-webkit-scrollbar': {
                    width: 8,
                    height: 8,
                },
                '*::-webkit-scrollbar-track': {
                    background: 'transparent',
                },
                '*::-webkit-scrollbar-thumb': {
                    background: '#cbd5e1',
                    borderRadius: 4,
                },
                '*::-webkit-scrollbar-thumb:hover': {
                    background: '#94a3b8',
                },
            },
        },
        MuiButton: {
            defaultProps: {
                disableElevation: true,
            },
            styleOverrides: {
                root: {
                    textTransform: 'none',
                    fontWeight: 600,
                    borderRadius: 8,
                    padding: '9px 20px',
                    fontSize: '0.875rem',
                    transition: 'all 0.2s ease',
                },
                contained: {
                    boxShadow: 'none',
                    '&:hover': {
                        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
                        transform: 'translateY(-1px)',
                    },
                },
                outlined: {
                    borderColor: '#e2e8f0',
                    color: '#334155',
                    '&:hover': {
                        borderColor: '#cbd5e1',
                        backgroundColor: '#f8fafc',
                    },
                },
                sizeLarge: {
                    padding: '12px 24px',
                    fontSize: '0.9375rem',
                },
                sizeSmall: {
                    padding: '6px 14px',
                    fontSize: '0.8125rem',
                },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: {
                    borderRadius: 12,
                    boxShadow: '0 1px 3px 0 rgba(15, 23, 42, 0.08)',
                    border: '1px solid #e2e8f0',
                    transition: 'all 0.2s ease',
                },
            },
        },
        MuiTextField: {
            defaultProps: {
                size: 'small',
            },
            styleOverrides: {
                root: {
                    '& .MuiOutlinedInput-root': {
                        borderRadius: 8,
                        backgroundColor: '#ffffff',
                        transition: 'all 0.2s ease',
                        '& fieldset': {
                            borderColor: '#e2e8f0',
                        },
                        '&:hover fieldset': {
                            borderColor: '#cbd5e1',
                        },
                        '&.Mui-focused fieldset': {
                            borderColor: '#2563eb',
                            borderWidth: 2,
                        },
                    },
                    '& .MuiInputLabel-root': {
                        fontSize: '0.875rem',
                        color: '#64748b',
                        '&.Mui-focused': {
                            color: '#2563eb',
                        },
                    },
                },
            },
        },
        MuiTableCell: {
            styleOverrides: {
                root: {
                    borderColor: '#f1f5f9',
                    padding: '14px 16px',
                    fontSize: '0.875rem',
                },
                head: {
                    fontWeight: 600,
                    backgroundColor: '#f8fafc',
                    color: '#475569',
                    fontSize: '0.75rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    borderBottom: '1px solid #e2e8f0',
                    padding: '12px 16px',
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: { backgroundImage: 'none' },
            },
        },
        MuiChip: {
            styleOverrides: {
                root: {
                    fontWeight: 600,
                    fontSize: '0.75rem',
                },
            },
        },
        MuiListItemButton: {
            styleOverrides: {
                root: {
                    borderRadius: 8,
                    marginBottom: 2,
                    transition: 'all 0.15s ease',
                },
            },
        },
    },
});

export default theme;