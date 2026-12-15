import {
    Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Typography,
} from '@mui/material';

const ReportTable = ({ columns, rows = [], emptyMessage = 'Không có dữ liệu phù hợp', onRowClick }) => (
    <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
        <Table size="small" aria-label="Bảng báo cáo">
            <TableHead>
                <TableRow sx={{ bgcolor: '#f8fafc' }}>
                    {columns.map((column) => (
                        <TableCell
                            key={column.key}
                            align={column.align || 'left'}
                            sx={{ color: '#475569', fontWeight: 700, whiteSpace: 'nowrap' }}
                        >
                            {column.label}
                        </TableCell>
                    ))}
                </TableRow>
            </TableHead>
            <TableBody>
                {rows.length > 0 ? rows.map((row, index) => (
                    <TableRow
                        key={row.taskId || index}
                        hover
                        onClick={() => onRowClick?.(row)}
                        sx={onRowClick ? { cursor: 'pointer' } : undefined}
                    >
                        {columns.map((column) => (
                            <TableCell key={column.key} align={column.align || 'left'}>
                                {column.render ? column.render(row) : row[column.key] ?? '—'}
                            </TableCell>
                        ))}
                    </TableRow>
                )) : (
                    <TableRow>
                        <TableCell colSpan={columns.length} align="center" sx={{ py: 4 }}>
                            <Typography variant="body2" color="text.secondary">
                                {emptyMessage}
                            </Typography>
                        </TableCell>
                    </TableRow>
                )}
            </TableBody>
        </Table>
    </TableContainer>
);

export default ReportTable;
