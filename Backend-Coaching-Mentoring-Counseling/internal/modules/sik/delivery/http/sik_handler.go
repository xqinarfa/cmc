package http

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	sikdomain "github.com/kalanara/cmc-backend/internal/modules/sik/domain"
	userdomain "github.com/kalanara/cmc-backend/internal/modules/user/domain"
	"github.com/kalanara/cmc-backend/internal/platform/middleware"
	"github.com/kalanara/cmc-backend/internal/platform/security"
	sharederrors "github.com/kalanara/cmc-backend/internal/shared/domain"
	"github.com/kalanara/cmc-backend/pkg/response"
)

type SIKHandler struct {
	sikUsecase     sikdomain.SIKUsecase
	userRepo       userdomain.UserRepository
	passwordHasher *security.PasswordHasher
}

func NewSIKHandler(sikUsecase sikdomain.SIKUsecase, userRepo userdomain.UserRepository, optionalHasher ...*security.PasswordHasher) *SIKHandler {
	var hasher *security.PasswordHasher
	if len(optionalHasher) > 0 && optionalHasher[0] != nil {
		hasher = optionalHasher[0]
	} else {
		hasher = security.NewPasswordHasher(12)
	}
	return &SIKHandler{
		sikUsecase:     sikUsecase,
		userRepo:       userRepo,
		passwordHasher: hasher,
	}
}

// GetByNIP retrieves employee data from SIK by their official NIP.
// @Summary      Get SIK Pegawai by NIP
// @Description  Mengambil data pegawai resmi dari master SIK Kemenhub berdasarkan NIP
// @Tags         SIK
// @Produce      json
// @Param        nip   path      string  true  "Nomor Induk Pegawai (NIP)"
// @Success      200   {object}  response.StandardResponse{data=domain.Pegawai}
// @Failure      400   {object}  response.StandardResponse
// @Failure      404   {object}  response.StandardResponse
// @Router       /api/v1/sik/pegawai/{nip} [get]
func (h *SIKHandler) GetByNIP(c *gin.Context) {
	nip := c.Param("nip")
	pegawai, err := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), nip)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Data pegawai SIK berhasil ditemukan", pegawai)
}

// ListOrSearch searches or lists employees from SIK.
// @Summary      Search SIK Pegawai
// @Description  Pencarian data pegawai SIK berdasarkan nama, NIP, jabatan, unit kerja, satuan kerja, atau eselon
// @Tags         SIK
// @Produce      json
// @Param        q             query     string  false  "Kata kunci pencarian (nama, NIP)"
// @Param        unit_kerja    query     string  false  "Filter berdasarkan Unit Kerja"
// @Param        sub_unit_kerja query    string  false  "Filter berdasarkan Sub Unit Kerja"
// @Param        satuan_kerja  query     string  false  "Filter berdasarkan Satuan Kerja"
// @Param        eselon        query     string  false  "Filter berdasarkan Eselon"
// @Param        limit         query     int     false  "Jumlah item per halaman (default 20)"
// @Param        offset        query     int     false  "Offset data (default 0)"
// @Success      200           {object}  response.StandardResponse
// @Router       /api/v1/sik/pegawai [get]
func (h *SIKHandler) ListOrSearch(c *gin.Context) {
	query := c.Query("q")
	unitKerja := c.Query("unit_kerja")
	subUnitKerja := c.Query("sub_unit_kerja")
	satuanKerja := c.Query("satuan_kerja")
	eselon := c.Query("eselon")
	status := c.Query("status")
	if status == "" {
		status = c.Query("status_kepegawaian")
	}
	limit, errLimit := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if errLimit != nil || limit <= 0 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}

	page := 1
	offset := 0
	if rawPage := strings.TrimSpace(c.Query("page")); rawPage != "" {
		if parsedPage, errPage := strconv.Atoi(rawPage); errPage == nil && parsedPage > 0 {
			page = parsedPage
		}
		offset = (page - 1) * limit
	} else {
		parsedOffset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
		if parsedOffset < 0 {
			parsedOffset = 0
		}
		offset = parsedOffset
		page = (offset / limit) + 1
	}

	includeStats := strings.EqualFold(strings.TrimSpace(c.Query("include_stats")), "true") || strings.TrimSpace(c.Query("include_stats")) == "1"
	structuralOnly := strings.EqualFold(strings.TrimSpace(c.Query("structural_only")), "true") || strings.TrimSpace(c.Query("structural_only")) == "1"

	var list []sikdomain.Pegawai
	var total int64
	var err error

	if unitKerja != "" || subUnitKerja != "" || satuanKerja != "" || eselon != "" || structuralOnly || (status != "" && status != "all") {
		filter := sikdomain.PegawaiFilter{
			Query:             query,
			UnitKerja:         unitKerja,
			SubUnitKerja:      subUnitKerja,
			SatuanKerja:       satuanKerja,
			Eselon:            eselon,
			StatusKepegawaian: status,
			StructuralOnly:    structuralOnly,
		}
		list, total, err = h.sikUsecase.FilterPegawai(c.Request.Context(), filter, limit, offset)
	} else {
		list, total, err = h.sikUsecase.SearchPegawai(c.Request.Context(), query, limit, offset)
	}

	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if len(list) > 0 && h.userRepo != nil {
		nips := make([]string, 0, len(list))
		for _, p := range list {
			if p.NIP != "" {
				nips = append(nips, p.NIP)
			}
		}
		if infoMap, errInfo := h.userRepo.FindPractitionerInfoByNIPs(c.Request.Context(), nips); errInfo == nil {
			for i := range list {
				if info, ok := infoMap[list[i].NIP]; ok {
					if info.Role != "" {
						list[i].SystemRole = string(info.Role)
					} else {
						list[i].SystemRole = "client"
					}
					list[i].IsCoach = info.IsCoach
					list[i].IsMentor = info.IsMentor
					list[i].IsConsultant = info.IsConsultant
					list[i].IsPractitionerAvailable = info.IsPractitionerAvailable
					list[i].CertificatesCount = info.CertificatesCount
				} else {
					list[i].SystemRole = "client"
				}
			}
		}
	}

	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}

	payload := gin.H{
		"items":       list,
		"total":       total,
		"page":        page,
		"limit":       limit,
		"offset":      offset,
		"total_pages": totalPages,
		"has_prev":    page > 1,
		"has_next":    page < totalPages,
	}

	if includeStats {
		if stats, statsErr := h.sikUsecase.GetSummaryCounts(c.Request.Context()); statsErr == nil && stats != nil {
			payload["stats"] = stats
		}
	}

	response.JSON(c, http.StatusOK, "Daftar pegawai SIK berhasil dimuat", payload)
}

// GetReferensi returns distinct reference values (Eselon, Satuan Kerja, Unit Kerja) directly from SIK.
// @Summary      Get SIK References
// @Description  Mengambil daftar referensi organisasi (Eselon, Satuan Kerja, Unit Kerja) dari data SIK
// @Tags         SIK
// @Produce      json
// @Success      200     {object}  response.StandardResponse
// @Router       /api/v1/sik/referensi [get]
func (h *SIKHandler) GetReferensi(c *gin.Context) {
	ref, err := h.sikUsecase.GetReferensi(c.Request.Context())
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Referensi master SIK berhasil dimuat", ref)
}

// Me retrieves SIK employee details for the currently authenticated user.
// @Summary      Get My SIK Profile
// @Description  Mengambil data lengkap SIK dari user yang sedang login
// @Tags         SIK
// @Produce      json
// @Security     BearerAuth
// @Success      200   {object}  response.StandardResponse{data=domain.Pegawai}
// @Failure      401   {object}  response.StandardResponse
// @Failure      404   {object}  response.StandardResponse
// @Router       /api/v1/sik/me [get]
func (h *SIKHandler) Me(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}

	userID, ok := userIDVal.(uuid.UUID)
	if !ok {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid user id", nil)
		return
	}

	user, err := h.userRepo.FindByID(c.Request.Context(), userID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if user.NIP == "" {
		response.Error(c, http.StatusBadRequest, "NIP_NOT_SET", "User belum memiliki NIP terasosiasi", nil)
		return
	}

	pegawai, err := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), user.NIP)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Profil SIK pegawai berhasil dimuat", pegawai)
}

// SyncMaster synchronizes master employee registry from SIK, optionally filtered by selected unit kerja (up to 5 offices concurrently).
// @Summary      Sync Master SIK Pegawai
// @Description  Sinkronisasi data master pegawai SIK Kementerian Perhubungan dengan kredensial sistem resmi (mendukung sinkronisasi hingga 5 kantor bersamaan)
// @Tags         SIK
// @Accept       json
// @Produce      json
// @Param        request       body      domain.SIKSyncRequest false "Pilihan unit kerja untuk disinkronkan (maksimal 5 kantor)"
// @Success      200   {object}  response.StandardResponse{data=domain.SIKSyncResult}
// @Failure      400   {object}  response.StandardResponse
// @Failure      500   {object}  response.StandardResponse
// @Router       /api/v1/sik/sync [post]
func (h *SIKHandler) SyncMaster(c *gin.Context) {
	var req sikdomain.SIKSyncRequest
	_ = c.ShouldBindJSON(&req)

	if len(req.UnitKerjaIDs) > 5 || len(req.UnitKerjaNames) > 5 {
		response.Error(c, http.StatusBadRequest, "MAX_UNITS_EXCEEDED", "Maksimal 5 kantor untuk disinkronkan secara bersamaan", nil)
		return
	}

	var result *sikdomain.SIKSyncResult
	var err error

	if len(req.UnitKerjaIDs) > 0 || len(req.UnitKerjaNames) > 0 {
		result, err = h.sikUsecase.SyncUnits(c.Request.Context(), req.UnitKerjaIDs, req.UnitKerjaNames)
	} else {
		result, err = h.sikUsecase.SyncMaster(c.Request.Context())
	}

	if err != nil {
		response.Error(c, http.StatusInternalServerError, "SYNC_FAILED", "Gagal melakukan sinkronisasi master SIK", err.Error())
		return
	}

	response.JSON(c, http.StatusOK, "Master data SIK Kemenhub berhasil disinkronkan", result)
}

// LookupPegawaiSIK searches live employee candidates from SIK Kemenhub SOAP by NIP, Nama, and optional UnitKerja.
// @Summary      Lookup Pegawai SIK Live by Nama / NIP
// @Description  Mencari data pegawai secara langsung di layanan SOAP SIK Kemenhub berdasarkan NIP dan/atau Nama sebelum ditambahkan ke aplikasi
// @Tags         SIK
// @Accept       json
// @Produce      json
// @Param        request  body      domain.SIKPegawaiLookupRequest  true  "Kriteria pencarian pegawai (NIP dan/atau Nama)"
// @Success      200      {object}  response.StandardResponse{data=domain.SIKPegawaiLookupResult}
// @Failure      400      {object}  response.StandardResponse
// @Failure      500      {object}  response.StandardResponse
// @Router       /api/v1/sik/pegawai/lookup [post]
func (h *SIKHandler) LookupPegawaiSIK(c *gin.Context) {
	var req sikdomain.SIKPegawaiLookupRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Format JSON tidak valid", err.Error())
		return
	}

	if strings.TrimSpace(req.NIP) == "" && strings.TrimSpace(req.Nama) == "" {
		response.Error(c, http.StatusBadRequest, "MISSING_QUERY", "Masukkan NIP atau Nama pegawai yang ingin dicari di SIK", nil)
		return
	}

	// Use extended timeout for live external SIK SOAP calls
	soapCtx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 45*time.Second)
	defer cancel()

	result, err := h.sikUsecase.LookupPegawaiSIK(soapCtx, req)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "LOOKUP_FAILED", err.Error(), nil)
		return
	}

	msg := fmt.Sprintf("Ditemukan %d pegawai di SIK Kemenhub", result.Total)
	if result.Total == 0 {
		msg = "Pegawai tidak ditemukan di SIK Kemenhub"
	}

	response.JSON(c, http.StatusOK, msg, result)
}

// SyncPegawaiIndividual synchronizes specific employee(s) by NIP and/or Nama from SIK into the application database.
// @Summary      Sync Individual Pegawai from SIK
// @Description  Menambahkan atau memperbarui pegawai tertentu dari SIK Kemenhub ke database aplikasi berdasarkan NIP dan/atau Nama
// @Tags         SIK
// @Accept       json
// @Produce      json
// @Param        request  body      domain.SIKIndividualSyncRequest  true  "Daftar NIP dan/atau Nama pegawai yang akan disinkronkan"
// @Success      200      {object}  response.StandardResponse{data=domain.SIKIndividualSyncResult}
// @Failure      400      {object}  response.StandardResponse
// @Failure      500      {object}  response.StandardResponse
// @Router       /api/v1/sik/pegawai/sync [post]
func (h *SIKHandler) SyncPegawaiIndividual(c *gin.Context) {
	var req sikdomain.SIKIndividualSyncRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Format JSON tidak valid", err.Error())
		return
	}

	if strings.TrimSpace(req.NIP) == "" && strings.TrimSpace(req.Nama) == "" && len(req.NIPs) == 0 {
		response.Error(c, http.StatusBadRequest, "MISSING_TARGET", "NIP atau Nama pegawai wajib diisi untuk sinkronisasi", nil)
		return
	}

	triggeredByNIP := ""
	triggeredByName := "Administrator"
	if userIDVal, exists := c.Get("UserID"); exists && h.userRepo != nil {
		if userID, ok := userIDVal.(uuid.UUID); ok {
			if actor, err := h.userRepo.FindByID(c.Request.Context(), userID); err == nil && actor != nil {
				triggeredByNIP = actor.NIP
				if strings.TrimSpace(actor.FullName) != "" {
					triggeredByName = actor.FullName
				}
			}
		}
	}

	soapCtx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 45*time.Second)
	defer cancel()

	result, err := h.sikUsecase.SyncPegawaiIndividual(soapCtx, req, triggeredByNIP, triggeredByName)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INDIVIDUAL_SYNC_FAILED", err.Error(), nil)
		return
	}

	response.JSON(c, http.StatusOK, result.Message, result)
}

// ListSyncHistory retrieves paginated synchronization audit runs.
// @Summary      List SIK Sync History
// @Description  Mengambil riwayat sinkronisasi SIK dan catatan perubahan pegawai
// @Tags         SIK
// @Produce      json
// @Param        status        query     string  false  "Filter status sinkronisasi (SUCCESS, FAILED, PARTIAL)"
// @Param        limit         query     int     false  "Jumlah item per halaman (default 20)"
// @Param        offset        query     int     false  "Offset data (default 0)"
// @Success      200           {object}  response.StandardResponse
// @Router       /api/v1/sik/sync-history [get]
func (h *SIKHandler) ListSyncHistory(c *gin.Context) {
	status := c.Query("status")
	limit, errLimit := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if errLimit != nil || limit <= 0 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}

	page := 1
	offset := 0
	if rawPage := strings.TrimSpace(c.Query("page")); rawPage != "" {
		if parsedPage, errPage := strconv.Atoi(rawPage); errPage == nil && parsedPage > 0 {
			page = parsedPage
		}
		offset = (page - 1) * limit
	} else {
		parsedOffset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
		if parsedOffset < 0 {
			parsedOffset = 0
		}
		offset = parsedOffset
		page = (offset / limit) + 1
	}

	list, total, err := h.sikUsecase.ListSyncHistories(c.Request.Context(), limit, offset, status)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "FETCH_FAILED", "Gagal memuat riwayat sinkronisasi SIK", err.Error())
		return
	}

	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}

	response.JSON(c, http.StatusOK, "Riwayat sinkronisasi SIK berhasil dimuat", gin.H{
		"items":       list,
		"total":       total,
		"page":        page,
		"limit":       limit,
		"offset":      offset,
		"total_pages": totalPages,
	})
}

// GetSyncHistoryDetail retrieves a single synchronization run including its full changes log.
// @Summary      Get SIK Sync History Detail
// @Description  Mengambil detail riwayat sinkronisasi SIK berdasarkan ID
// @Tags         SIK
// @Produce      json
// @Param        id            path      string  true   "ID Riwayat Sinkronisasi"
// @Success      200           {object}  response.StandardResponse
// @Router       /api/v1/sik/sync-history/{id} [get]
func (h *SIKHandler) GetSyncHistoryDetail(c *gin.Context) {
	id := c.Param("id")
	item, err := h.sikUsecase.GetSyncHistoryByID(c.Request.Context(), id)
	if err != nil {
		response.Error(c, http.StatusNotFound, "NOT_FOUND", "Riwayat sinkronisasi tidak ditemukan", err.Error())
		return
	}

	response.JSON(c, http.StatusOK, "Detail riwayat sinkronisasi berhasil dimuat", item)
}

// ResetPassword resets an employee's password to their NIP so they can log in immediately.
// @Summary      Reset Pegawai Password to NIP
// @Description  Mengatur ulang kata sandi pegawai menjadi NIP agar dapat login menggunakan data pegawai yang baru disinkronkan
// @Tags         SIK
// @Accept       json
// @Produce      json
// @Param        nip   path      string  false  "Nomor Induk Pegawai (NIP)"
// @Success      200   {object}  response.StandardResponse
// @Failure      400   {object}  response.StandardResponse
// @Failure      404   {object}  response.StandardResponse
// @Router       /api/v1/sik/pegawai/{nip}/reset-password [post]
func (h *SIKHandler) ResetPassword(c *gin.Context) {
	nip := strings.TrimSpace(c.Param("nip"))
	if nip == "" {
		nip = strings.TrimSpace(c.Query("nip"))
	}
	if nip == "" {
		var req struct {
			NIP string `json:"nip"`
		}
		if err := c.ShouldBindJSON(&req); err == nil && req.NIP != "" {
			nip = strings.TrimSpace(req.NIP)
		}
	}

	if nip == "" {
		response.Error(c, http.StatusBadRequest, "INVALID_NIP", "NIP pegawai wajib diisi", nil)
		return
	}

	// 1. Find employee in SIK master registry
	pegawai, err := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), nip)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	// 2. Hash NIP as the password
	hashedPassword, err := h.passwordHasher.HashPassword(nip)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "HASH_FAILED", "Gagal memproses kata sandi baru", err.Error())
		return
	}

	now := time.Now().UTC()
	rawBytes, _ := json.Marshal(pegawai)
	sikDataStr := string(rawBytes)
	if sikDataStr == "" {
		sikDataStr = "{}"
	}

	// 3. Check if user already exists in users table
	user, err := h.userRepo.FindByNIP(c.Request.Context(), nip)
	if err == nil && user != nil {
		// Update existing user: reset password and refresh SIK profile data
		user.PasswordHash = hashedPassword
		user.IsActive = true
		user.FullName = pegawai.FormatNamaLengkap()
		user.Jabatan = pegawai.Jabatan
		user.JenisJabatan = pegawai.JenisJabatan
		user.PangkatGolongan = pegawai.FormatPangkatGolongan()
		user.UnitKerja = pegawai.UnitKerja
		user.SubUnitKerja = pegawai.SubUnitKerja
		user.SubUnitKerjaKode = pegawai.SubUnitKerjaKode
		user.SatuanKerja = pegawai.SatuanKerja
		user.InstansiInduk = pegawai.InstansiInduk
		user.Eselon = pegawai.Eselon
		user.StatusKepegawaian = pegawai.StatusKepegawaian
		user.PendidikanTerakhir = pegawai.PendidikanTerakhir
		user.AtasanLangsungNIP = pegawai.AtasanLangsungNIP
		user.AtasanLangsungNama = pegawai.AtasanLangsungNama
		user.AtasanLangsungJabatan = pegawai.AtasanLangsungJabatan
		user.MasaKerjaTahun = pegawai.MasaKerjaTahun
		user.MasaKerjaBulan = pegawai.MasaKerjaBulan
		user.SIKData = sikDataStr
		if user.Email == "" {
			email := strings.TrimSpace(pegawai.EmailDinas)
			if email == "" {
				email = strings.TrimSpace(pegawai.EmailPribadi)
			}
			if email == "" {
				email = fmt.Sprintf("%s@dephub.go.id", nip)
			}
			user.Email = email
		}
		user.SIKSyncedAt = &now

		if updateErr := h.userRepo.Update(c.Request.Context(), user); updateErr != nil {
			response.Error(c, http.StatusInternalServerError, "UPDATE_FAILED", "Gagal memperbarui kata sandi user", updateErr.Error())
			return
		}
	} else if errors.Is(err, sharederrors.ErrUserNotFound) || user == nil {
		// Create new user record provisioned from SIK with password = NIP
		email := strings.TrimSpace(pegawai.EmailDinas)
		if email == "" {
			email = strings.TrimSpace(pegawai.EmailPribadi)
		}
		if email == "" {
			email = fmt.Sprintf("%s@dephub.go.id", nip)
		}

		// Ensure email is not duplicated with another NIP
		existingEmailUser, _ := h.userRepo.FindByEmail(c.Request.Context(), email)
		if existingEmailUser != nil && existingEmailUser.NIP != nip {
			email = fmt.Sprintf("%s@dephub.go.id", nip)
		}

		newUser := &userdomain.User{
			ID:                 uuid.New(),
			NIP:                nip,
			Email:              email,
			PasswordHash:       hashedPassword,
			FullName:           pegawai.FormatNamaLengkap(),
			Role:               userdomain.RolePegawai,
			Phone:              pegawai.NoHP,
			AvatarURL:          pegawai.FotoURL,
			Provider:           "LOCAL",
			IsActive:           true,
			GelarDepan:         pegawai.GelarDepan,
			GelarBelakang:      pegawai.GelarBelakang,
			TempatLahir:        pegawai.TempatLahir,
			TanggalLahir:       pegawai.TanggalLahir,
			JenisKelamin:       pegawai.JenisKelamin,
			Agama:              pegawai.Agama,
			Jabatan:            pegawai.Jabatan,
			JenisJabatan:       pegawai.JenisJabatan,
			PangkatGolongan:    pegawai.FormatPangkatGolongan(),
			UnitKerja:          pegawai.UnitKerja,
			SubUnitKerja:       pegawai.SubUnitKerja,
			SubUnitKerjaKode:   pegawai.SubUnitKerjaKode,
			SatuanKerja:        pegawai.SatuanKerja,
			InstansiInduk:      pegawai.InstansiInduk,
			Eselon:             pegawai.Eselon,
			StatusKepegawaian:  pegawai.StatusKepegawaian,
			PendidikanTerakhir: pegawai.PendidikanTerakhir,
			AtasanLangsungNIP:  pegawai.AtasanLangsungNIP,
			AtasanLangsungNama: pegawai.AtasanLangsungNama,
			AtasanLangsungJabatan: pegawai.AtasanLangsungJabatan,
			MasaKerjaTahun:     pegawai.MasaKerjaTahun,
			MasaKerjaBulan:     pegawai.MasaKerjaBulan,
			SIKData:            sikDataStr,
			SIKSyncedAt:        &now,
		}

		if createErr := h.userRepo.Create(c.Request.Context(), newUser); createErr != nil {
			response.Error(c, http.StatusInternalServerError, "CREATE_FAILED", "Gagal mendaftarkan user pegawai baru", createErr.Error())
			return
		}
	} else {
		response.Error(c, http.StatusInternalServerError, "DATABASE_ERROR", "Terjadi kesalahan saat memeriksa akun pegawai", err.Error())
		return
	}

	response.JSON(c, http.StatusOK, "Kata sandi pegawai berhasil di-reset menjadi NIP", gin.H{
		"nip":              nip,
		"nama":             pegawai.FormatNamaLengkap(),
		"password_default": nip,
		"role":             "client",
		"email":            pegawai.EmailDinas,
	})
}

// GetRoleByNIP retrieves the current system role and unit admin quota statistics for an employee.
// @Summary      Get Pegawai System Role and Unit Admin Quota
// @Description  Mengambil role aktif user serta informasi statistik jumlah admin dalam unit kerja terkait
// @Tags         SIK
// @Produce      json
// @Param        nip   path      string  true  "Nomor Induk Pegawai (NIP)"
// @Success      200   {object}  response.StandardResponse
// @Failure      400   {object}  response.StandardResponse
// @Failure      404   {object}  response.StandardResponse
// @Router       /api/v1/sik/pegawai/{nip}/role [get]
func (h *SIKHandler) GetRoleByNIP(c *gin.Context) {
	nip := strings.TrimSpace(c.Param("nip"))
	if nip == "" {
		response.Error(c, http.StatusBadRequest, "INVALID_NIP", "NIP pegawai wajib diisi", nil)
		return
	}

	pegawai, err := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), nip)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	currentRole := userdomain.RolePegawai
	isRegistered := false

	user, err := h.userRepo.FindByNIP(c.Request.Context(), nip)
	if err == nil && user != nil {
		currentRole = user.Role.Normalize()
		isRegistered = true
	}

	adminCount := int64(0)
	if h.userRepo != nil && pegawai.UnitKerja != "" {
		adminCount, _ = h.userRepo.CountAdminsByUnitKerja(c.Request.Context(), pegawai.UnitKerja)
	}

	roleLabel := "Pegawai"
	switch currentRole {
	case userdomain.RoleSuperAdmin:
		roleLabel = "Super Admin"
	case userdomain.RoleAdmin:
		roleLabel = "Admin Unit Kerja"
	case userdomain.RolePegawai:
		roleLabel = "Pegawai"
	}

	response.JSON(c, http.StatusOK, "Informasi peran pegawai berhasil dimuat", gin.H{
		"nip":                nip,
		"nama":               pegawai.FormatNamaLengkap(),
		"unit_kerja":         pegawai.UnitKerja,
		"role":               string(currentRole),
		"role_label":         roleLabel,
		"is_registered":      isRegistered,
		"unit_admins_count":  adminCount,
		"target_admin_quota": 2,
	})
}

// UpdateRoleByNIP updates or provisions an employee's system role (e.g. admin unit kerja, coach, mentor, counselor, client).
// @Summary      Update Pegawai System Role
// @Description  Menetapkan atau mengubah peran pengguna pegawai (misalnya menjadikan Admin Unit Kerja)
// @Tags         SIK
// @Accept       json
// @Produce      json
// @Param        nip     path      string  true  "Nomor Induk Pegawai (NIP)"
// @Param        request body      object  true  "Role update payload (e.g. {\"role\": \"admin\"})"
// @Success      200     {object}  response.StandardResponse
// @Failure      400     {object}  response.StandardResponse
// @Failure      404     {object}  response.StandardResponse
// @Router       /api/v1/sik/pegawai/{nip}/role [post]
func (h *SIKHandler) UpdateRoleByNIP(c *gin.Context) {
	// Cek otorisasi: hanya super_admin yang berhak mengubah peran pegawai
	if roleVal, exists := c.Get(middleware.ContextKeyRole); exists {
		var userRole userdomain.Role
		if r, ok := roleVal.(userdomain.Role); ok {
			userRole = r
		} else if s, ok := roleVal.(string); ok {
			userRole = userdomain.Role(s)
		}
		if userRole.Normalize() != userdomain.RoleSuperAdmin {
			response.Error(c, http.StatusForbidden, "FORBIDDEN", "Manajemen hak akses ini untuk Super Admin saja", nil)
			return
		}
	}

	nip := strings.TrimSpace(c.Param("nip"))
	if nip == "" {
		response.Error(c, http.StatusBadRequest, "INVALID_NIP", "NIP pegawai wajib diisi", nil)
		return
	}

	var req struct {
		Role string `json:"role"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Format JSON payload tidak valid", err.Error())
		return
	}

	targetRole := userdomain.Role(strings.TrimSpace(strings.ToLower(req.Role))).Normalize()
	if !targetRole.IsValid() {
		response.Error(c, http.StatusBadRequest, "INVALID_ROLE", "Peran tidak valid. Pilihan: super_admin, admin, pegawai", nil)
		return
	}

	pegawai, err := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), nip)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	now := time.Now().UTC()
	user, err := h.userRepo.FindByNIP(c.Request.Context(), nip)
	if err == nil && user != nil {
		user.Role = targetRole
		user.IsActive = true
		if updateErr := h.userRepo.Update(c.Request.Context(), user); updateErr != nil {
			response.Error(c, http.StatusInternalServerError, "UPDATE_FAILED", "Gagal memperbarui peran pegawai", updateErr.Error())
			return
		}
	} else if errors.Is(err, sharederrors.ErrUserNotFound) || user == nil {
		hashedPassword, _ := h.passwordHasher.HashPassword(nip)
		email := strings.TrimSpace(pegawai.EmailDinas)
		if email == "" {
			email = strings.TrimSpace(pegawai.EmailPribadi)
		}
		if email == "" {
			email = fmt.Sprintf("%s@dephub.go.id", nip)
		}
		existingEmailUser, _ := h.userRepo.FindByEmail(c.Request.Context(), email)
		if existingEmailUser != nil && existingEmailUser.NIP != nip {
			email = fmt.Sprintf("%s@dephub.go.id", nip)
		}

		rawBytes, _ := json.Marshal(pegawai)
		sikDataStr := string(rawBytes)
		if sikDataStr == "" {
			sikDataStr = "{}"
		}

		newUser := &userdomain.User{
			ID:                 uuid.New(),
			NIP:                nip,
			Email:              email,
			PasswordHash:       hashedPassword,
			FullName:           pegawai.FormatNamaLengkap(),
			Role:               targetRole,
			Phone:              pegawai.NoHP,
			AvatarURL:          pegawai.FotoURL,
			Provider:           "LOCAL",
			IsActive:           true,
			GelarDepan:         pegawai.GelarDepan,
			GelarBelakang:      pegawai.GelarBelakang,
			TempatLahir:        pegawai.TempatLahir,
			TanggalLahir:       pegawai.TanggalLahir,
			JenisKelamin:       pegawai.JenisKelamin,
			Agama:              pegawai.Agama,
			Jabatan:            pegawai.Jabatan,
			JenisJabatan:       pegawai.JenisJabatan,
			PangkatGolongan:    pegawai.FormatPangkatGolongan(),
			UnitKerja:          pegawai.UnitKerja,
			SubUnitKerja:       pegawai.SubUnitKerja,
			SubUnitKerjaKode:   pegawai.SubUnitKerjaKode,
			SatuanKerja:        pegawai.SatuanKerja,
			InstansiInduk:      pegawai.InstansiInduk,
			Eselon:             pegawai.Eselon,
			StatusKepegawaian:  pegawai.StatusKepegawaian,
			PendidikanTerakhir: pegawai.PendidikanTerakhir,
			AtasanLangsungNIP:  pegawai.AtasanLangsungNIP,
			AtasanLangsungNama: pegawai.AtasanLangsungNama,
			AtasanLangsungJabatan: pegawai.AtasanLangsungJabatan,
			MasaKerjaTahun:     pegawai.MasaKerjaTahun,
			MasaKerjaBulan:     pegawai.MasaKerjaBulan,
			SIKData:            sikDataStr,
			SIKSyncedAt:        &now,
		}

		if createErr := h.userRepo.Create(c.Request.Context(), newUser); createErr != nil {
			response.Error(c, http.StatusInternalServerError, "CREATE_FAILED", "Gagal mendaftarkan user pegawai dengan peran baru", createErr.Error())
			return
		}
	} else {
		response.Error(c, http.StatusInternalServerError, "DATABASE_ERROR", "Terjadi kesalahan saat memeriksa akun pegawai", err.Error())
		return
	}

	adminCount := int64(0)
	if h.userRepo != nil && pegawai.UnitKerja != "" {
		adminCount, _ = h.userRepo.CountAdminsByUnitKerja(c.Request.Context(), pegawai.UnitKerja)
	}

	roleLabel := "Pegawai"
	switch targetRole {
	case userdomain.RoleSuperAdmin:
		roleLabel = "Super Admin"
	case userdomain.RoleAdmin:
		roleLabel = "Admin Unit Kerja"
	case userdomain.RolePegawai:
		roleLabel = "Pegawai"
	}

	response.JSON(c, http.StatusOK, fmt.Sprintf("Peran pegawai berhasil diperbarui menjadi %s", roleLabel), gin.H{
		"nip":                nip,
		"nama":               pegawai.FormatNamaLengkap(),
		"unit_kerja":         pegawai.UnitKerja,
		"role":               string(targetRole),
		"role_label":         roleLabel,
		"unit_admins_count":  adminCount,
		"target_admin_quota": 2,
	})
}

var unsafeFilenameRe = regexp.MustCompile(`[^a-zA-Z0-9._-]+`)

func (h *SIKHandler) ensureUserAccountForPegawai(ctx context.Context, pegawai *sikdomain.Pegawai) (*userdomain.User, error) {
	nip := strings.TrimSpace(pegawai.NIP)
	user, err := h.userRepo.FindByNIP(ctx, nip)
	if err == nil && user != nil {
		return user, nil
	}
	if !errors.Is(err, sharederrors.ErrUserNotFound) && user != nil {
		return nil, err
	}

	hashedPassword, hashErr := h.passwordHasher.HashPassword(nip)
	if hashErr != nil {
		return nil, hashErr
	}

	now := time.Now().UTC()
	rawBytes, _ := json.Marshal(pegawai)
	sikDataStr := string(rawBytes)
	if sikDataStr == "" {
		sikDataStr = "{}"
	}

	email := strings.TrimSpace(pegawai.EmailDinas)
	if email == "" {
		email = strings.TrimSpace(pegawai.EmailPribadi)
	}
	if email == "" {
		email = fmt.Sprintf("%s@dephub.go.id", nip)
	}
	if existingEmailUser, _ := h.userRepo.FindByEmail(ctx, email); existingEmailUser != nil && existingEmailUser.NIP != nip {
		email = fmt.Sprintf("%s@dephub.go.id", nip)
	}

	newUser := &userdomain.User{
		ID:                      uuid.New(),
		NIP:                     nip,
		Email:                   email,
		PasswordHash:            hashedPassword,
		FullName:                pegawai.FormatNamaLengkap(),
		Role:                    userdomain.RolePegawai,
		Phone:                   pegawai.NoHP,
		AvatarURL:               pegawai.FotoURL,
		Provider:                "LOCAL",
		IsActive:                true,
		GelarDepan:              pegawai.GelarDepan,
		GelarBelakang:           pegawai.GelarBelakang,
		TempatLahir:             pegawai.TempatLahir,
		TanggalLahir:            pegawai.TanggalLahir,
		JenisKelamin:            pegawai.JenisKelamin,
		Agama:                   pegawai.Agama,
		Jabatan:                 pegawai.Jabatan,
		JenisJabatan:            pegawai.JenisJabatan,
		PangkatGolongan:         pegawai.FormatPangkatGolongan(),
		UnitKerja:               pegawai.UnitKerja,
		SubUnitKerja:            pegawai.SubUnitKerja,
		SubUnitKerjaKode:        pegawai.SubUnitKerjaKode,
		SatuanKerja:             pegawai.SatuanKerja,
		InstansiInduk:           pegawai.InstansiInduk,
		Eselon:                  pegawai.Eselon,
		StatusKepegawaian:       pegawai.StatusKepegawaian,
		PendidikanTerakhir:      pegawai.PendidikanTerakhir,
		AtasanLangsungNIP:       pegawai.AtasanLangsungNIP,
		AtasanLangsungNama:      pegawai.AtasanLangsungNama,
		AtasanLangsungJabatan:   pegawai.AtasanLangsungJabatan,
		MasaKerjaTahun:          pegawai.MasaKerjaTahun,
		MasaKerjaBulan:          pegawai.MasaKerjaBulan,
		IsPractitionerAvailable: true,
		SIKData:                 sikDataStr,
		SIKSyncedAt:             &now,
	}

	if createErr := h.userRepo.Create(ctx, newUser); createErr != nil {
		return nil, createErr
	}
	return newUser, nil
}

// GetPractitionerByNIP retrieves practitioner roles (Coach, Mentor, Consultant), availability, and uploaded certificates.
func (h *SIKHandler) GetPractitionerByNIP(c *gin.Context) {
	nip := strings.TrimSpace(c.Param("nip"))
	if nip == "" {
		response.Error(c, http.StatusBadRequest, "INVALID_NIP", "NIP pegawai wajib diisi", nil)
		return
	}

	pegawai, err := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), nip)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	isCoach := false
	isMentor := false
	isConsultant := false
	isAvailable := true
	isRegistered := false

	if user, uErr := h.userRepo.FindByNIP(c.Request.Context(), nip); uErr == nil && user != nil {
		isCoach = user.IsCoach
		isMentor = user.IsMentor
		isConsultant = user.IsConsultant
		isAvailable = user.IsPractitionerAvailable
		isRegistered = true
	}

	certs, _ := h.userRepo.ListCertificatesByNIP(c.Request.Context(), nip)
	if certs == nil {
		certs = []userdomain.PractitionerCertificate{}
	}

	response.JSON(c, http.StatusOK, "Informasi praktisi pegawai berhasil dimuat", gin.H{
		"nip":                       nip,
		"nama":                      pegawai.FormatNamaLengkap(),
		"unit_kerja":                pegawai.UnitKerja,
		"jabatan":                   pegawai.Jabatan,
		"is_registered":             isRegistered,
		"is_coach":                  isCoach,
		"is_mentor":                 isMentor,
		"is_consultant":             isConsultant,
		"is_practitioner_available": isAvailable,
		"certificates":              certs,
	})
}

// UpdatePractitionerByNIP sets or updates an employee's practitioner designations (Coach, Mentor, Consultant) and availability.
func (h *SIKHandler) UpdatePractitionerByNIP(c *gin.Context) {
	nip := strings.TrimSpace(c.Param("nip"))
	if nip == "" {
		response.Error(c, http.StatusBadRequest, "INVALID_NIP", "NIP pegawai wajib diisi", nil)
		return
	}

	var req struct {
		IsCoach                 bool  `json:"is_coach"`
		IsMentor                bool  `json:"is_mentor"`
		IsConsultant            bool  `json:"is_consultant"`
		IsPractitionerAvailable *bool `json:"is_practitioner_available"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Format data praktisi tidak valid", err.Error())
		return
	}

	pegawai, err := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), nip)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	user, err := h.ensureUserAccountForPegawai(c.Request.Context(), pegawai)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "PROVISION_FAILED", "Gagal menyiapkan akun pegawai", err.Error())
		return
	}

	hadAnyRole := user.HasPractitionerRole()
	user.IsCoach = req.IsCoach
	user.IsMentor = req.IsMentor
	user.IsConsultant = req.IsConsultant

	if req.IsPractitionerAvailable != nil {
		user.IsPractitionerAvailable = *req.IsPractitionerAvailable
	} else if !hadAnyRole && user.HasPractitionerRole() {
		// Newly designated practitioner defaults to Tersedia
		user.IsPractitionerAvailable = true
	}

	if updateErr := h.userRepo.Update(c.Request.Context(), user); updateErr != nil {
		response.Error(c, http.StatusInternalServerError, "UPDATE_FAILED", "Gagal memperbarui penetapan praktisi pegawai", updateErr.Error())
		return
	}

	certs, _ := h.userRepo.ListCertificatesByNIP(c.Request.Context(), nip)
	if certs == nil {
		certs = []userdomain.PractitionerCertificate{}
	}

	var activeLabels []string
	if user.IsCoach {
		activeLabels = append(activeLabels, "Coach")
	}
	if user.IsMentor {
		activeLabels = append(activeLabels, "Mentor")
	}
	if user.IsConsultant {
		activeLabels = append(activeLabels, "Consultant")
	}

	msg := "Penetapan praktisi pegawai berhasil diperbarui"
	if len(activeLabels) > 0 {
		msg = fmt.Sprintf("Pegawai berhasil ditetapkan sebagai %s", strings.Join(activeLabels, ", "))
	} else {
		msg = "Penetapan Coach/Mentor/Consultant pegawai telah dicabut"
	}

	response.JSON(c, http.StatusOK, msg, gin.H{
		"nip":                       nip,
		"nama":                      pegawai.FormatNamaLengkap(),
		"unit_kerja":                pegawai.UnitKerja,
		"is_coach":                  user.IsCoach,
		"is_mentor":                 user.IsMentor,
		"is_consultant":             user.IsConsultant,
		"is_practitioner_available": user.IsPractitionerAvailable,
		"certificates":              certs,
	})
}

// UploadPractitionerCertificate uploads a certificate file with title and description for an employee.
func (h *SIKHandler) UploadPractitionerCertificate(c *gin.Context) {
	nip := strings.TrimSpace(c.Param("nip"))
	if nip == "" {
		response.Error(c, http.StatusBadRequest, "INVALID_NIP", "NIP pegawai wajib diisi", nil)
		return
	}

	title := strings.TrimSpace(c.PostForm("title"))
	description := strings.TrimSpace(c.PostForm("description"))
	if title == "" {
		response.Error(c, http.StatusBadRequest, "MISSING_TITLE", "Judul sertifikat wajib diisi", nil)
		return
	}
	if description == "" {
		response.Error(c, http.StatusBadRequest, "MISSING_DESCRIPTION", "Deskripsi penjelasan sertifikat wajib diisi", nil)
		return
	}

	fileHeader, err := c.FormFile("file")
	if err != nil {
		response.Error(c, http.StatusBadRequest, "MISSING_FILE", "File sertifikat wajib diunggah", err.Error())
		return
	}

	const maxCertSize = 10 * 1024 * 1024 // 10 MB
	if fileHeader.Size > maxCertSize {
		response.Error(c, http.StatusBadRequest, "FILE_TOO_LARGE", "Ukuran file sertifikat maksimal 10 MB", nil)
		return
	}

	ext := strings.ToLower(filepath.Ext(fileHeader.Filename))
	allowedExts := map[string]bool{
		".pdf":  true,
		".png":  true,
		".jpg":  true,
		".jpeg": true,
		".webp": true,
	}
	if !allowedExts[ext] {
		response.Error(c, http.StatusBadRequest, "INVALID_FILE_TYPE", "Format file harus berupa PDF, PNG, JPG, JPEG, atau WEBP", nil)
		return
	}

	pegawai, err := h.sikUsecase.GetPegawaiByNIP(c.Request.Context(), nip)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	var userID *uuid.UUID
	if user, uErr := h.userRepo.FindByNIP(c.Request.Context(), nip); uErr == nil && user != nil {
		idCopy := user.ID
		userID = &idCopy
	}

	safeNip := unsafeFilenameRe.ReplaceAllString(pegawai.NIP, "_")
	safeOriginalName := unsafeFilenameRe.ReplaceAllString(filepath.Base(fileHeader.Filename), "_")
	if len(safeOriginalName) > 100 {
		safeOriginalName = safeOriginalName[len(safeOriginalName)-100:]
	}

	certID := uuid.New()
	storedFileName := fmt.Sprintf("%s_%s", certID.String()[:8], safeOriginalName)
	relDir := filepath.Join("uploads", "practitioner-certificates", safeNip)
	if mkErr := os.MkdirAll(relDir, 0o755); mkErr != nil {
		response.Error(c, http.StatusInternalServerError, "STORAGE_ERROR", "Gagal menyiapkan direktori penyimpanan sertifikat", mkErr.Error())
		return
	}

	fullPath := filepath.Join(relDir, storedFileName)
	if saveErr := c.SaveUploadedFile(fileHeader, fullPath); saveErr != nil {
		response.Error(c, http.StatusInternalServerError, "UPLOAD_FAILED", "Gagal menyimpan file sertifikat", saveErr.Error())
		return
	}

	fileURL := fmt.Sprintf("/uploads/practitioner-certificates/%s/%s", safeNip, storedFileName)
	mimeType := fileHeader.Header.Get("Content-Type")
	if mimeType == "" {
		if ext == ".pdf" {
			mimeType = "application/pdf"
		} else {
			mimeType = "image/" + strings.TrimPrefix(ext, ".")
		}
	}

	cert := &userdomain.PractitionerCertificate{
		ID:          certID,
		NIP:         nip,
		UserID:      userID,
		Title:       title,
		Description: description,
		FileName:    fileHeader.Filename,
		FileURL:     fileURL,
		FileSize:    fileHeader.Size,
		MimeType:    mimeType,
	}

	if createErr := h.userRepo.CreateCertificate(c.Request.Context(), cert); createErr != nil {
		_ = os.Remove(fullPath)
		response.Error(c, http.StatusInternalServerError, "CREATE_CERT_FAILED", "Gagal menyimpan data sertifikat ke database", createErr.Error())
		return
	}

	response.JSON(c, http.StatusCreated, "Sertifikat praktisi berhasil diunggah", cert)
}

// DeletePractitionerCertificate deletes an uploaded practitioner certificate by ID.
func (h *SIKHandler) DeletePractitionerCertificate(c *gin.Context) {
	nip := strings.TrimSpace(c.Param("nip"))
	certIDStr := strings.TrimSpace(c.Param("certId"))

	certID, err := uuid.Parse(certIDStr)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_CERT_ID", "ID sertifikat tidak valid", nil)
		return
	}

	cert, err := h.userRepo.FindCertificateByID(c.Request.Context(), certID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if nip != "" && cert.NIP != nip {
		response.Error(c, http.StatusForbidden, "FORBIDDEN", "Sertifikat tidak sesuai dengan NIP pegawai", nil)
		return
	}

	if delErr := h.userRepo.DeleteCertificate(c.Request.Context(), certID); delErr != nil {
		response.Error(c, http.StatusInternalServerError, "DELETE_FAILED", "Gagal menghapus sertifikat", delErr.Error())
		return
	}

	if strings.HasPrefix(cert.FileURL, "/uploads/") {
		diskPath := filepath.FromSlash(strings.TrimPrefix(cert.FileURL, "/"))
		_ = os.Remove(diskPath)
	}

	response.JSON(c, http.StatusOK, "Sertifikat praktisi berhasil dihapus", gin.H{
		"id":  certID,
		"nip": cert.NIP,
	})
}




