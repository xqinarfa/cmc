package http

import (
	"archive/zip"
	"bytes"
	"encoding/csv"
	"encoding/xml"
	"fmt"
	"io"
	"math"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/kalanara/cmc-backend/pkg/response"
)

type PractitionerImportRowResult struct {
	Row     int      `json:"row"`
	NIP     string   `json:"nip"`
	Nama    string   `json:"nama,omitempty"`
	Roles   []string `json:"roles,omitempty"`
	Status  string   `json:"status"` // "success" | "failed" | "skipped"
	Message string   `json:"message"`
}

// DownloadPractitionerImportTemplate generates and streams a valid .xlsx Excel template for bulk Coach/Mentor/Consultant import.
func (h *SIKHandler) DownloadPractitionerImportTemplate(c *gin.Context) {
	data, err := buildPractitionerImportTemplateXLSX()
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "TEMPLATE_ERROR", "Gagal membuat template Excel", err.Error())
		return
	}

	c.Header("Content-Disposition", `attachment; filename="Template_Impor_Coach_CMC.xlsx"`)
	c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	c.Header("Content-Length", strconv.Itoa(len(data)))
	c.Data(http.StatusOK, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data)
}

// ImportPractitionersExcel handles POST /api/v1/sik/practitioners/import-excel
// Accepts .xlsx or .csv file and bulk-assigns Coach / Mentor / Consultant flags based on NIP.
func (h *SIKHandler) ImportPractitionersExcel(c *gin.Context) {
	fileHeader, err := c.FormFile("file")
	if err != nil || fileHeader == nil {
		response.Error(c, http.StatusBadRequest, "MISSING_FILE", "File Excel (.xlsx) atau CSV wajib diunggah pada field 'file'", nil)
		return
	}

	const maxBytes = 10 << 20 // 10 MB
	if fileHeader.Size > maxBytes {
		response.Error(c, http.StatusBadRequest, "FILE_TOO_LARGE", "Ukuran file maksimal 10 MB", nil)
		return
	}

	ext := strings.ToLower(filepath.Ext(fileHeader.Filename))
	if ext != ".xlsx" && ext != ".csv" {
		response.Error(c, http.StatusBadRequest, "INVALID_FILE_TYPE", "Format file harus .xlsx (Excel) atau .csv", nil)
		return
	}

	f, err := fileHeader.Open()
	if err != nil {
		response.Error(c, http.StatusBadRequest, "READ_FAILED", "Gagal membuka file yang diunggah", err.Error())
		return
	}
	defer f.Close()

	rawBytes, err := io.ReadAll(io.LimitReader(f, maxBytes+1))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "READ_FAILED", "Gagal membaca isi file", err.Error())
		return
	}

	var rows [][]string
	if ext == ".xlsx" {
		rows, err = parseXLSXRows(rawBytes)
	} else {
		rows, err = parseCSVRows(rawBytes)
	}
	if err != nil {
		response.Error(c, http.StatusBadRequest, "PARSE_FAILED", "Gagal membaca file Excel/CSV. Pastikan menggunakan format template yang benar.", err.Error())
		return
	}
	if len(rows) < 2 {
		response.Error(c, http.StatusBadRequest, "EMPTY_DATA", "File tidak memiliki baris data praktisi (minimal 1 baris header dan 1 baris data)", nil)
		return
	}

	// Detect column indices from header row (case-insensitive & flexible naming)
	colIdx := map[string]int{
		"nip":        -1,
		"coach":      -1,
		"mentor":     -1,
		"consultant": -1,
		"tersedia":   -1,
		"peran":      -1,
		"nama":       -1,
	}
	for i, hCell := range rows[0] {
		key := normalizeExcelHeader(hCell)
		switch {
		case key == "nip" || strings.HasPrefix(key, "nip"):
			if colIdx["nip"] == -1 {
				colIdx["nip"] = i
			}
		case key == "coach" || key == "iscoach" || key == "is_coach":
			colIdx["coach"] = i
		case key == "mentor" || key == "ismentor" || key == "is_mentor":
			colIdx["mentor"] = i
		case key == "consultant" || key == "konselor" || key == "counselor" || key == "isconsultant" || key == "is_consultant":
			colIdx["consultant"] = i
		case key == "tersedia" || key == "available" || key == "status" || key == "isavailable" || key == "is_practitioner_available":
			colIdx["tersedia"] = i
		case key == "peran" || key == "role" || key == "roles" || key == "jenis":
			colIdx["peran"] = i
		case strings.HasPrefix(key, "nama"):
			if colIdx["nama"] == -1 {
				colIdx["nama"] = i
			}
		}
	}

	// Fallback: if first column wasn't labeled "NIP", treat column 0 as NIP
	if colIdx["nip"] == -1 {
		colIdx["nip"] = 0
	}

	getCell := func(row []string, idx int) string {
		if idx < 0 || idx >= len(row) {
			return ""
		}
		return strings.TrimSpace(row[idx])
	}

	results := make([]PractitionerImportRowResult, 0, len(rows)-1)
	successCount := 0
	failedCount := 0
	skippedCount := 0

	for rowNum, row := range rows[1:] {
		excelRow := rowNum + 2
		rawNIP := getCell(row, colIdx["nip"])
		cleanNIP := normalizeExcelNIP(rawNIP)
		if cleanNIP == "" {
			// Skip completely blank trailing rows
			allBlank := true
			for _, cell := range row {
				if strings.TrimSpace(cell) != "" {
					allBlank = false
					break
				}
			}
			if allBlank {
				continue
			}
			skippedCount++
			results = append(results, PractitionerImportRowResult{
				Row:     excelRow,
				NIP:     rawNIP,
				Status:  "skipped",
				Message: "NIP kosong — baris dilewati",
			})
			continue
		}

		// Determine practitioner flags
		isCoach := false
		isMentor := false
		isConsultant := false
		hasExplicitRoleColumn := colIdx["coach"] >= 0 || colIdx["mentor"] >= 0 || colIdx["consultant"] >= 0 || colIdx["peran"] >= 0

		if colIdx["coach"] >= 0 {
			isCoach = parseExcelBool(getCell(row, colIdx["coach"]))
		}
		if colIdx["mentor"] >= 0 {
			isMentor = parseExcelBool(getCell(row, colIdx["mentor"]))
		}
		if colIdx["consultant"] >= 0 {
			isConsultant = parseExcelBool(getCell(row, colIdx["consultant"]))
		}
		if colIdx["peran"] >= 0 {
			peranStr := strings.ToLower(getCell(row, colIdx["peran"]))
			if strings.Contains(peranStr, "coach") {
				isCoach = true
			}
			if strings.Contains(peranStr, "mentor") {
				isMentor = true
			}
			if strings.Contains(peranStr, "consult") || strings.Contains(peranStr, "konsel") {
				isConsultant = true
			}
		}

		// If the Excel only provides NIP (or left role columns blank), default to Coach = true
		if !hasExplicitRoleColumn || (!isCoach && !isMentor && !isConsultant &&
			getCell(row, colIdx["coach"]) == "" &&
			getCell(row, colIdx["mentor"]) == "" &&
			getCell(row, colIdx["consultant"]) == "" &&
			getCell(row, colIdx["peran"]) == "") {
			isCoach = true
		}

		isAvailable := true
		if colIdx["tersedia"] >= 0 {
			rawAvail := getCell(row, colIdx["tersedia"])
			if rawAvail != "" {
				isAvailable = parseExcelBool(rawAvail)
			}
		}

		pegawai, errLookup := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), cleanNIP)
		if errLookup != nil || pegawai == nil {
			failedCount++
			results = append(results, PractitionerImportRowResult{
				Row:     excelRow,
				NIP:     cleanNIP,
				Nama:    getCell(row, colIdx["nama"]),
				Status:  "failed",
				Message: "NIP tidak ditemukan di Master Pegawai SIK",
			})
			continue
		}

		user, errProv := h.ensureUserAccountForPegawai(c.Request.Context(), pegawai)
		if errProv != nil {
			failedCount++
			results = append(results, PractitionerImportRowResult{
				Row:     excelRow,
				NIP:     cleanNIP,
				Nama:    pegawai.FormatNamaLengkap(),
				Status:  "failed",
				Message: "Gagal menyiapkan akun pengguna pegawai",
			})
			continue
		}

		user.IsCoach = isCoach
		user.IsMentor = isMentor
		user.IsConsultant = isConsultant
		user.IsPractitionerAvailable = isAvailable

		if errUpd := h.userRepo.Update(c.Request.Context(), user); errUpd != nil {
			failedCount++
			results = append(results, PractitionerImportRowResult{
				Row:     excelRow,
				NIP:     cleanNIP,
				Nama:    pegawai.FormatNamaLengkap(),
				Status:  "failed",
				Message: "Gagal menyimpan penetapan praktisi",
			})
			continue
		}

		var roleLabels []string
		if isCoach {
			roleLabels = append(roleLabels, "Coach")
		}
		if isMentor {
			roleLabels = append(roleLabels, "Mentor")
		}
		if isConsultant {
			roleLabels = append(roleLabels, "Consultant")
		}
		msg := "Berhasil ditetapkan sebagai " + strings.Join(roleLabels, ", ")
		if len(roleLabels) == 0 {
			msg = "Penetapan praktisi dicabut"
		}

		successCount++
		results = append(results, PractitionerImportRowResult{
			Row:     excelRow,
			NIP:     cleanNIP,
			Nama:    pegawai.FormatNamaLengkap(),
			Roles:   roleLabels,
			Status:  "success",
			Message: msg,
		})
	}

	response.JSON(c, http.StatusOK, fmt.Sprintf("Impor selesai: %d berhasil, %d gagal", successCount, failedCount), gin.H{
		"total_rows":    len(results),
		"success_count": successCount,
		"failed_count":  failedCount,
		"skipped_count": skippedCount,
		"results":       results,
	})
}

func normalizeExcelHeader(s string) string {
	s = strings.TrimPrefix(s, "\uFEFF")
	s = strings.ToLower(strings.TrimSpace(s))
	s = strings.ReplaceAll(s, " ", "")
	s = strings.ReplaceAll(s, "-", "")
	return s
}

func normalizeExcelNIP(raw string) string {
	s := strings.TrimSpace(raw)
	s = strings.TrimPrefix(s, "'")
	s = strings.Trim(s, `"`)
	s = strings.ReplaceAll(s, " ", "")
	if s == "" {
		return ""
	}
	// Handle scientific notation if Excel saved 18-digit NIP as number (e.g. 1.98501E+17)
	if strings.ContainsAny(s, "eE") {
		if f, err := strconv.ParseFloat(s, 64); err == nil && !math.IsNaN(f) && !math.IsInf(f, 0) {
			s = strconv.FormatInt(int64(math.Round(f)), 10)
		}
	}
	return s
}

func parseExcelBool(val string) bool {
	v := strings.ToLower(strings.TrimSpace(val))
	switch v {
	case "ya", "yes", "y", "true", "1", "aktif", "v", "✓", "x", "coach", "mentor", "consultant", "konselor":
		return true
	default:
		return false
	}
}

func parseCSVRows(data []byte) ([][]string, error) {
	cleaned := bytes.TrimPrefix(data, []byte{0xEF, 0xBB, 0xBF})
	firstLine := string(cleaned)
	if idx := strings.IndexAny(firstLine, "\r\n"); idx >= 0 {
		firstLine = firstLine[:idx]
	}
	delimiter := ','
	if strings.Count(firstLine, ";") > strings.Count(firstLine, ",") {
		delimiter = ';'
	}
	r := csv.NewReader(bytes.NewReader(cleaned))
	r.Comma = delimiter
	r.FieldsPerRecord = -1
	r.LazyQuotes = true
	return r.ReadAll()
}

// parseXLSXRows reads the first worksheet of an Office Open XML (.xlsx) workbook using Go stdlib.
func parseXLSXRows(data []byte) ([][]string, error) {
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, fmt.Errorf("invalid xlsx archive: %w", err)
	}

	var sharedStrings []string
	var sheetFile *zip.File

	for _, f := range zr.File {
		name := strings.ToLower(f.Name)
		if name == "xl/sharedstrings.xml" {
			rc, errOpen := f.Open()
			if errOpen == nil {
				sharedStrings = parseSharedStringsXML(rc)
				_ = rc.Close()
			}
		}
		if name == "xl/worksheets/sheet1.xml" {
			sheetFile = f
		} else if sheetFile == nil && strings.HasPrefix(name, "xl/worksheets/sheet") && strings.HasSuffix(name, ".xml") {
			sheetFile = f
		}
	}

	if sheetFile == nil {
		return nil, fmt.Errorf("worksheet tidak ditemukan dalam file .xlsx")
	}

	rc, err := sheetFile.Open()
	if err != nil {
		return nil, err
	}
	defer rc.Close()

	type xlsxIS struct {
		T string `xml:"t"`
		R []struct {
			T string `xml:"t"`
		} `xml:"r"`
	}
	type xlsxCell struct {
		Ref string `xml:"r,attr"`
		T   string `xml:"t,attr"`
		V   string `xml:"v"`
		IS  xlsxIS `xml:"is"`
	}
	type xlsxRow struct {
		Cells []xlsxCell `xml:"c"`
	}
	type xlsxSheet struct {
		Rows []xlsxRow `xml:"sheetData>row"`
	}

	var sheet xlsxSheet
	if err := xml.NewDecoder(rc).Decode(&sheet); err != nil {
		return nil, fmt.Errorf("failed to decode worksheet xml: %w", err)
	}

	result := make([][]string, 0, len(sheet.Rows))
	for _, row := range sheet.Rows {
		var rowVals []string
		for _, cell := range row.Cells {
			colIdx := excelColRefToIndex(cell.Ref)
			if colIdx < 0 {
				colIdx = len(rowVals)
			}
			for len(rowVals) <= colIdx {
				rowVals = append(rowVals, "")
			}

			val := ""
			switch cell.T {
			case "s":
				if idx, errConv := strconv.Atoi(strings.TrimSpace(cell.V)); errConv == nil && idx >= 0 && idx < len(sharedStrings) {
					val = sharedStrings[idx]
				}
			case "inlineStr":
				if cell.IS.T != "" {
					val = cell.IS.T
				} else if len(cell.IS.R) > 0 {
					var sb strings.Builder
					for _, run := range cell.IS.R {
						sb.WriteString(run.T)
					}
					val = sb.String()
				}
			default:
				val = cell.V
			}
			rowVals[colIdx] = strings.TrimSpace(val)
		}
		result = append(result, rowVals)
	}
	return result, nil
}

func parseSharedStringsXML(r io.Reader) []string {
	type siRun struct {
		T string `xml:"t"`
	}
	type siItem struct {
		T string  `xml:"t"`
		R []siRun `xml:"r"`
	}
	type sst struct {
		SI []siItem `xml:"si"`
	}
	var doc sst
	if err := xml.NewDecoder(r).Decode(&doc); err != nil {
		return nil
	}
	out := make([]string, 0, len(doc.SI))
	for _, si := range doc.SI {
		if len(si.R) > 0 {
			var sb strings.Builder
			for _, run := range si.R {
				sb.WriteString(run.T)
			}
			out = append(out, sb.String())
		} else {
			out = append(out, si.T)
		}
	}
	return out
}

func excelColRefToIndex(ref string) int {
	ref = strings.ToUpper(strings.TrimSpace(ref))
	if ref == "" {
		return -1
	}
	col := 0
	found := false
	for i := 0; i < len(ref); i++ {
		ch := ref[i]
		if ch >= 'A' && ch <= 'Z' {
			found = true
			col = col*26 + int(ch-'A'+1)
		} else {
			break
		}
	}
	if !found {
		return -1
	}
	return col - 1
}

// buildPractitionerImportTemplateXLSX produces a minimal, standards-compliant .xlsx workbook
// with inlineStr cells so 18-digit NIP values stay exact text in Microsoft Excel & LibreOffice.
func buildPractitionerImportTemplateXLSX() ([]byte, error) {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)

	files := map[string]string{
		"[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
		"_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
		"xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Daftar Coach" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`,
		"xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`,
		"xl/worksheets/sheet1.xml": buildSheetXML([][]string{
			{"NIP", "Nama (Opsional)", "Coach", "Mentor", "Consultant", "Tersedia"},
			{"198001012005011001", "Contoh Pegawai Coach", "Ya", "Tidak", "Tidak", "Ya"},
			{"198203152006042002", "Contoh Coach & Mentor", "Ya", "Ya", "Tidak", "Ya"},
		}),
	}

	for name, content := range files {
		w, err := zw.Create(name)
		if err != nil {
			return nil, err
		}
		if _, err := io.WriteString(w, content); err != nil {
			return nil, err
		}
	}

	if err := zw.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func buildSheetXML(rows [][]string) string {
	var sb strings.Builder
	sb.WriteString(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`)
	sb.WriteString(`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>`)
	for rIdx, row := range rows {
		sb.WriteString(fmt.Sprintf(`<row r="%d">`, rIdx+1))
		for cIdx, val := range row {
			colLetter := string(rune('A' + cIdx))
			var esc bytes.Buffer
			_ = xml.EscapeText(&esc, []byte(val))
			sb.WriteString(fmt.Sprintf(`<c r="%s%d" t="inlineStr"><is><t>%s</t></is></c>`, colLetter, rIdx+1, esc.String()))
		}
		sb.WriteString(`</row>`)
	}
	sb.WriteString(`</sheetData></worksheet>`)
	return sb.String()
}
