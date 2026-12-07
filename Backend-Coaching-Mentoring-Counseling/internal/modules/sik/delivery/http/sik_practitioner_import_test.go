package http

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestBuildAndParsePractitionerImportTemplateXLSX(t *testing.T) {
	raw, err := buildPractitionerImportTemplateXLSX()
	require.NoError(t, err)
	require.NotEmpty(t, raw)

	rows, err := parseXLSXRows(raw)
	require.NoError(t, err)
	require.Len(t, rows, 3)

	assert.Equal(t, []string{"NIP", "Nama (Opsional)", "Coach", "Mentor", "Consultant", "Tersedia"}, rows[0])
	assert.Equal(t, "198001012005011001", normalizeExcelNIP(rows[1][0]))
	assert.True(t, parseExcelBool(rows[1][2]))
	assert.False(t, parseExcelBool(rows[1][3]))
	assert.True(t, parseExcelBool(rows[2][2]))
	assert.True(t, parseExcelBool(rows[2][3]))
}

func TestParseCSVRows_SemicolonAndComma(t *testing.T) {
	csvData := []byte("\uFEFFNIP;Coach;Mentor;Consultant;Tersedia\n'198501012010011001;Ya;Tidak;Ya;Ya\n")
	rows, err := parseCSVRows(csvData)
	require.NoError(t, err)
	require.Len(t, rows, 2)
	assert.Equal(t, "198501012010011001", normalizeExcelNIP(rows[1][0]))
	assert.True(t, parseExcelBool(rows[1][1]))
	assert.False(t, parseExcelBool(rows[1][2]))
	assert.True(t, parseExcelBool(rows[1][3]))
}
