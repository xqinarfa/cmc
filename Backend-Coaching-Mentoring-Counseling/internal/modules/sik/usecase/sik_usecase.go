package usecase

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"

	"github.com/kalanara/cmc-backend/internal/config"
	sikdomain "github.com/kalanara/cmc-backend/internal/modules/sik/domain"
	sikrepo "github.com/kalanara/cmc-backend/internal/modules/sik/repository"
	unitdomain "github.com/kalanara/cmc-backend/internal/modules/unit_kerja/domain"
	sharederrors "github.com/kalanara/cmc-backend/internal/shared/domain"
)

type sikUsecase struct {
	sikRepo    sikdomain.SIKRepository
	unitRepo   unitdomain.UnitKerjaRepository
	sikCfg     config.SIKConfig
	soapClient *sikrepo.SOAPClient
}

func NewSIKUsecase(sikRepo sikdomain.SIKRepository, sikCfg config.SIKConfig, optionalUnitRepo ...unitdomain.UnitKerjaRepository) sikdomain.SIKUsecase {
	var unitRepo unitdomain.UnitKerjaRepository
	if len(optionalUnitRepo) > 0 {
		unitRepo = optionalUnitRepo[0]
	}
	slog.Info("Initializing SIK Usecase",
		"base_url", sikCfg.BaseURL,
		"username", sikCfg.Username,
		"password_len", len(sikCfg.Password),
	)

	return &sikUsecase{
		sikRepo:    sikRepo,
		unitRepo:   unitRepo,
		sikCfg:     sikCfg,
		soapClient: sikrepo.NewSOAPClient(sikCfg.BaseURL, sikCfg.Username, sikCfg.Password),
	}
}

func (u *sikUsecase) GetPegawaiByNIP(ctx context.Context, nip string) (*sikdomain.Pegawai, error) {
	cleanNIP := strings.TrimSpace(nip)
	if cleanNIP == "" {
		return nil, sharederrors.ErrBadRequest
	}

	pegawai, err := u.sikRepo.FindByNIP(ctx, cleanNIP)
	if err == nil && pegawai != nil {
		return pegawai, nil
	}

	// If not found locally, attempt to fetch from SIK SOAP directly
	if u.soapClient != nil {
		raw, errSOAP := u.soapClient.GetPegawaiByNIP(ctx, cleanNIP)
		if errSOAP == nil && raw != nil {
			p := u.mapSOAPToPegawai(*raw)
			_ = u.sikRepo.Save(ctx, &p)
			return &p, nil
		}
	}

	return nil, sharederrors.ErrPegawaiNotFound
}

func (u *sikUsecase) SearchPegawai(ctx context.Context, query string, limit, offset int) ([]sikdomain.Pegawai, int64, error) {
	return u.sikRepo.FindAll(ctx, query, limit, offset)
}

func (u *sikUsecase) FilterPegawai(ctx context.Context, filter sikdomain.PegawaiFilter, limit, offset int) ([]sikdomain.Pegawai, int64, error) {
	return u.sikRepo.FilterPegawai(ctx, filter, limit, offset)
}

func (u *sikUsecase) ListPegawaiByUnit(ctx context.Context, unitKerja string) ([]sikdomain.Pegawai, error) {
	cleanUnit := strings.TrimSpace(unitKerja)
	if cleanUnit == "" {
		return nil, sharederrors.ErrBadRequest
	}
	return u.sikRepo.FindByUnitKerja(ctx, cleanUnit)
}

func (u *sikUsecase) ListPegawaiBySatker(ctx context.Context, satuanKerja string) ([]sikdomain.Pegawai, error) {
	cleanSatker := strings.TrimSpace(satuanKerja)
	if cleanSatker == "" {
		return nil, sharederrors.ErrBadRequest
	}
	return u.sikRepo.FindBySatuanKerja(ctx, cleanSatker)
}

func (u *sikUsecase) GetReferensi(ctx context.Context) (*sikdomain.SIKReferensi, error) {
	return u.sikRepo.GetReferensi(ctx)
}

func (u *sikUsecase) GetSummaryCounts(ctx context.Context) (*sikdomain.SIKSummaryStats, error) {
	return u.sikRepo.GetSummaryCounts(ctx)
}

// resolveKantorInfo resolves an identifier or name into an official SIK (kode_kantor, nama_kantor).
func (u *sikUsecase) resolveKantorInfo(ctx context.Context, input string) (kodeKantor string, namaKantor string) {
	trimmed := strings.TrimSpace(input)
	lower := strings.ToLower(trimmed)

	// 1. Check ref_unit_kerja repository first (covers all 620+ Kemenhub offices)
	if u.unitRepo != nil && trimmed != "" {
		if unit, err := u.unitRepo.FindByID(ctx, trimmed); err == nil && unit != nil && len(unit.Kode) == 15 {
			return unit.Kode, unit.Nama
		}
		if unit, err := u.unitRepo.FindByNama(ctx, trimmed); err == nil && unit != nil && len(unit.Kode) == 15 {
			return unit.Kode, unit.Nama
		}
		if units, err := u.unitRepo.FindAll(ctx, "", trimmed); err == nil {
			for _, unit := range units {
				if len(unit.Kode) == 15 && (strings.EqualFold(unit.Kode, trimmed) || strings.EqualFold(unit.Nama, trimmed)) {
					return unit.Kode, unit.Nama
				}
			}
			for _, unit := range units {
				if len(unit.Kode) == 15 {
					return unit.Kode, unit.Nama
				}
			}
		}
	}

	// 2. If it's already a 15-character code
	if len(trimmed) == 15 {
		switch trimmed {
		case "008006000000000":
			return trimmed, "Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan"
		case "008001000000000":
			return trimmed, "Sekretariat Badan Pengembangan Sumber Daya Manusia Perhubungan"
		case "008002000000000":
			return trimmed, "Pusat Pengembangan Sumber Daya Manusia Perhubungan Darat"
		case "008003000000000":
			return trimmed, "Pusat Pengembangan Sumber Daya Manusia Perhubungan Laut"
		case "008004000000000":
			return trimmed, "Pusat Pengembangan Sumber Daya Manusia Perhubungan Udara"
		case "008007000000000":
			return trimmed, "Politeknik Penerbangan Indonesia Curug"
		default:
			return trimmed, ""
		}
	}

	// Common predefined map for BPSDM
	switch {
	case strings.Contains(lower, "aparatur") || strings.Contains(lower, "pusbang-aparatur"):
		return "008006000000000", "Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan"
	case strings.Contains(lower, "darat") || strings.Contains(lower, "pusbang-darat"):
		return "008002000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Darat"
	case strings.Contains(lower, "laut") || strings.Contains(lower, "pusbang-laut"):
		return "008003000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Laut"
	case strings.Contains(lower, "udara") || strings.Contains(lower, "pusbang-udara"):
		return "008004000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Udara"
	case strings.Contains(lower, "sekretariat") || strings.Contains(lower, "kepegawaian-tu-bpsdm"):
		return "008001000000000", "Sekretariat Badan Pengembangan Sumber Daya Manusia Perhubungan"
	case strings.Contains(lower, "curug") || strings.Contains(lower, "politeknik penerbangan"):
		return "008007000000000", "Politeknik Penerbangan Indonesia Curug"
	}

	// Try dynamic lookup from SIK get_list_data_kantor
	if u.soapClient != nil {
		kantorList, err := u.soapClient.GetListDataKantor(ctx, "008")
		if err == nil {
			for _, k := range kantorList {
				if strings.EqualFold(k.KodeKantor, trimmed) ||
					strings.EqualFold(k.NamaKantor, trimmed) ||
					strings.Contains(strings.ToLower(k.NamaKantor), lower) {
					return k.KodeKantor, k.NamaKantor
				}
			}
		}
	}

	// Fallback to Pusbang Aparatur
	return "008006000000000", "Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan"
}

func (u *sikUsecase) mapSOAPToPegawai(item sikrepo.SOAPItemPegawai) sikdomain.Pegawai {
	p := sikdomain.Pegawai{
		NIP:                strings.TrimSpace(item.NIP),
		Nama:               strings.TrimSpace(item.Nama),
		TanggalLahir:       strings.TrimSpace(item.TanggalLahir),
		TempatLahir:        strings.TrimSpace(item.TempatLahir),
		JenisKelamin:       strings.TrimSpace(item.JenisKelamin),
		UnitKerja:          strings.TrimSpace(item.Kantor),
		SubUnitKerja:       strings.TrimSpace(item.Subkantor),
		SubUnitKerjaKode:   strings.TrimSpace(item.KodeSubkantor),
		SatuanKerja:        strings.TrimSpace(item.Unit),
		Pangkat:            strings.TrimSpace(item.Pangkat),
		GolonganRuang:      strings.TrimSpace(item.Golongan),
		Eselon:             strings.TrimSpace(item.Eselon),
		EmailDinas:         strings.TrimSpace(item.Email),
		NoHP:               strings.TrimSpace(item.Telepon),
		PendidikanTerakhir: strings.TrimSpace(item.PendidikanTerakhir),
		FotoURL:            strings.TrimSpace(item.Foto),
		InstansiInduk:      "Kementerian Perhubungan",
	}

	if p.NIP == "" {
		p.NIP = strings.TrimSpace(item.NIK)
	}

	if item.JabatanStruktural != "" {
		p.Jabatan = strings.TrimSpace(item.JabatanStruktural)
		p.JenisJabatan = "Struktural"
	} else if item.JabatanFungsional != "" {
		p.Jabatan = strings.TrimSpace(item.JabatanFungsional)
		p.JenisJabatan = "Fungsional"
	} else {
		p.Jabatan = "Pelaksana"
		p.JenisJabatan = "Pelaksana"
	}

	jp := strings.ToLower(strings.TrimSpace(item.JenisPegawai))
	if jp == "pns" {
		p.StatusKepegawaian = "PNS"
	} else if strings.Contains(jp, "pppk") {
		p.StatusKepegawaian = "PPPK"
	} else {
		p.StatusKepegawaian = "NON_PNS"
	}

	return p
}

func (u *sikUsecase) syncSingleKantor(ctx context.Context, kodeKantor, namaKantor string) (int64, error) {
	if u.soapClient == nil {
		return 0, fmt.Errorf("soap client not configured")
	}

	rawItems, err := u.soapClient.GetPegawaiPerKantor(ctx, kodeKantor, namaKantor)
	if err != nil {
		return 0, fmt.Errorf("failed to fetch pegawai from sik soap: %w", err)
	}

	var savedCount int64
	for _, item := range rawItems {
		nip := strings.TrimSpace(item.NIP)
		nik := strings.TrimSpace(item.NIK)
		if nip == "" && nik == "" {
			continue
		}

		p := u.mapSOAPToPegawai(item)
		if p.UnitKerja == "" && namaKantor != "" {
			p.UnitKerja = namaKantor
		}
		if p.SatuanKerja == "" && strings.HasPrefix(kodeKantor, "008") {
			p.SatuanKerja = "Badan Pengembangan Sumber Daya Manusia Perhubungan"
		}

		if err := u.sikRepo.Save(ctx, &p); err == nil {
			savedCount++
		} else {
			slog.Warn("Failed to save SIK pegawai into DB", "nip", p.NIP, "nama", p.Nama, "error", err)
		}
	}

	// Trigger reference table sync if repository is available
	if u.unitRepo != nil {
		_ = u.unitRepo.SyncFromSIK(ctx)
	}

	slog.Info("SIK SOAP office sync completed",
		"kode_kantor", kodeKantor,
		"nama_kantor", namaKantor,
		"received_items", len(rawItems),
		"saved_count", savedCount,
	)

	return savedCount, nil
}

// SyncMaster synchronizes Pusbang SDM Aparatur Perhubungan master employee data from SIK SOAP.
func (u *sikUsecase) SyncMaster(ctx context.Context) (*sikdomain.SIKSyncResult, error) {
	kodeKantor := "008006000000000"
	namaKantor := "Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan"

	savedCount, err := u.syncSingleKantor(ctx, kodeKantor, namaKantor)
	if err != nil {
		slog.Error("Failed to sync master SIK", "error", err)
		return nil, err
	}

	totalInDB, _ := u.sikRepo.Count(ctx)

	return &sikdomain.SIKSyncResult{
		TotalPegawai: totalInDB,
		Source:       fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.sikCfg.Username),
		SyncedAt:     time.Now(),
		Message:      fmt.Sprintf("Master data pegawai berhasil disinkronkan dari SIK (%d pegawai tersinkron)", savedCount),
		Units: []sikdomain.UnitSyncResult{
			{
				UnitKerjaID:   "pusbang-aparatur",
				UnitKerjaNama: namaKantor,
				TotalPegawai:  savedCount,
				Success:       true,
				Message:       fmt.Sprintf("%d pegawai berhasil disinkronkan dari SIK", savedCount),
			},
		},
	}, nil
}

// SyncUnits synchronizes up to 5 offices concurrently from SIK SOAP.
func (u *sikUsecase) SyncUnits(ctx context.Context, unitIDs []string, unitNames []string) (*sikdomain.SIKSyncResult, error) {
	// Deduplicate targets
	seen := make(map[string]bool)
	var rawTargets []string

	for _, id := range unitIDs {
		trimmed := strings.TrimSpace(id)
		if trimmed != "" && !seen[strings.ToLower(trimmed)] {
			seen[strings.ToLower(trimmed)] = true
			rawTargets = append(rawTargets, trimmed)
		}
	}
	for _, name := range unitNames {
		trimmed := strings.TrimSpace(name)
		if trimmed != "" && !seen[strings.ToLower(trimmed)] {
			seen[strings.ToLower(trimmed)] = true
			rawTargets = append(rawTargets, trimmed)
		}
	}

	if len(rawTargets) == 0 {
		return u.SyncMaster(ctx)
	}

	if len(rawTargets) > 5 {
		return nil, errors.New("Maksimal 5 kantor untuk disinkronkan secara bersamaan")
	}

	type resolvedTarget struct {
		Original   string
		KodeKantor string
		NamaKantor string
	}

	resolved := make([]resolvedTarget, len(rawTargets))
	for i, t := range rawTargets {
		kKode, kNama := u.resolveKantorInfo(ctx, t)
		if kNama == "" {
			kNama = t
		}
		resolved[i] = resolvedTarget{
			Original:   t,
			KodeKantor: kKode,
			NamaKantor: kNama,
		}
	}

	// Concurrent execution (up to 5 workers)
	var wg sync.WaitGroup
	var mu sync.Mutex
	unitResults := make([]sikdomain.UnitSyncResult, len(resolved))

	for idx, target := range resolved {
		wg.Add(1)
		go func(index int, tgt resolvedTarget) {
			defer wg.Done()

			count, err := u.syncSingleKantor(ctx, tgt.KodeKantor, tgt.NamaKantor)
			success := err == nil
			msg := fmt.Sprintf("%d pegawai terverifikasi dan tersimpan", count)
			if err != nil {
				msg = fmt.Sprintf("Gagal sinkronisasi: %v", err)
			}

			res := sikdomain.UnitSyncResult{
				UnitKerjaID:   tgt.Original,
				UnitKerjaNama: tgt.NamaKantor,
				TotalPegawai:  count,
				Success:       success,
				Message:       msg,
			}

			mu.Lock()
			unitResults[index] = res
			mu.Unlock()
		}(idx, target)
	}

	wg.Wait()

	var totalSynced int64
	for _, r := range unitResults {
		totalSynced += r.TotalPegawai
	}

	return &sikdomain.SIKSyncResult{
		TotalPegawai: totalSynced,
		Source:       fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.sikCfg.Username),
		SyncedAt:     time.Now(),
		Message:      fmt.Sprintf("Sinkronisasi %d kantor berhasil diselesaikan (%d pegawai tersinkron)", len(unitResults), totalSynced),
		Units:        unitResults,
	}, nil
}

func (u *sikUsecase) ListSyncHistories(ctx context.Context, limit, offset int, status string) ([]sikdomain.SIKSyncHistory, int64, error) {
	return u.sikRepo.FindSyncHistories(ctx, limit, offset, status)
}

func (u *sikUsecase) GetSyncHistoryByID(ctx context.Context, id string) (*sikdomain.SIKSyncHistory, error) {
	return u.sikRepo.FindSyncHistoryByID(ctx, id)
}

// normalizeNameForMatch removes punctuation and collapses whitespace for flexible name matching.
func normalizeNameForMatch(s string) string {
	replacer := strings.NewReplacer(".", " ", ",", " ", "-", " ", "'", "", "`", "")
	cleaned := replacer.Replace(strings.ToLower(strings.TrimSpace(s)))
	return strings.Join(strings.Fields(cleaned), " ")
}

// matchesNameQuery checks whether every token in query appears in fullName (case/punctuation insensitive).
func matchesNameQuery(fullName, query string) bool {
	normQuery := normalizeNameForMatch(query)
	if normQuery == "" {
		return true
	}
	normTarget := normalizeNameForMatch(fullName)
	for _, token := range strings.Fields(normQuery) {
		if !strings.Contains(normTarget, token) {
			return false
		}
	}
	return true
}

// matchesNIPQuery checks if targetNIP contains cleanNIP (or exact match).
func matchesNIPQuery(targetNIP, queryNIP string) bool {
	cleanQuery := strings.ReplaceAll(strings.TrimSpace(queryNIP), " ", "")
	if cleanQuery == "" {
		return true
	}
	return strings.Contains(strings.TrimSpace(targetNIP), cleanQuery)
}

// LookupPegawaiSIK searches employee candidates live in SIK Kemenhub SOAP by NIP, Nama, and optional UnitKerja.
func (u *sikUsecase) LookupPegawaiSIK(ctx context.Context, req sikdomain.SIKPegawaiLookupRequest) (*sikdomain.SIKPegawaiLookupResult, error) {
	if u.soapClient == nil {
		return nil, fmt.Errorf("layanan SOAP SIK belum terkonfigurasi")
	}

	cleanNIP := strings.ReplaceAll(strings.TrimSpace(req.NIP), " ", "")
	cleanNama := strings.TrimSpace(req.Nama)
	cleanUnit := strings.TrimSpace(req.UnitKerja)
	if strings.EqualFold(cleanUnit, "all") {
		cleanUnit = ""
	}

	if cleanNIP == "" && cleanNama == "" {
		return nil, fmt.Errorf("masukkan NIP atau Nama pegawai yang ingin dicari di SIK")
	}

	sourceLabel := fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.sikCfg.Username)
	resultMap := make(map[string]sikdomain.SIKPegawaiLookupItem)
	var searchedScope string
	var hint string

	addCandidate := func(p sikdomain.Pegawai) {
		if p.NIP == "" {
			return
		}
		if _, exists := resultMap[p.NIP]; exists {
			return
		}
		existing, err := u.sikRepo.FindByNIP(ctx, p.NIP)
		alreadyExists := err == nil && existing != nil
		nameMatched := matchesNameQuery(p.FormatNamaLengkap(), cleanNama) || matchesNameQuery(p.Nama, cleanNama)
		resultMap[p.NIP] = sikdomain.SIKPegawaiLookupItem{
			Pegawai:       p,
			AlreadyExists: alreadyExists,
			NameMatched:   nameMatched,
		}
	}

	// 1. Direct lookup via get_pegawai_by_nip when NIP is provided (searches across ALL Kemenhub)
	if cleanNIP != "" {
		raw, err := u.soapClient.GetPegawaiByNIP(ctx, cleanNIP)
		if err == nil && raw != nil {
			p := u.mapSOAPToPegawai(*raw)
			if p.NIP != "" {
				addCandidate(p)
				searchedScope = fmt.Sprintf("Pencarian langsung NIP %s di seluruh SIK Kemenhub", cleanNIP)
			}
		} else {
			slog.Info("SIK GetPegawaiByNIP returned no direct match", "nip", cleanNIP, "error", err)
		}
	}

	// 2. If direct NIP lookup returned nothing (e.g. searching by Nama only, or partial NIP), search by office/BPSDM + local DB
	if len(resultMap) == 0 {
		if cleanUnit != "" {
			kodeKantor, namaKantor := u.resolveKantorInfo(ctx, cleanUnit)
			searchedScope = fmt.Sprintf("Pencarian live SIK pada kantor: %s", namaKantor)
			if namaKantor == "" {
				searchedScope = fmt.Sprintf("Pencarian live SIK pada kode kantor: %s", kodeKantor)
			}
			rawItems, err := u.soapClient.GetPegawaiPerKantor(ctx, kodeKantor, namaKantor)
			if err != nil {
				return nil, fmt.Errorf("gagal mencari pegawai di SIK pada kantor %s: %w", cleanUnit, err)
			}
			for _, item := range rawItems {
				p := u.mapSOAPToPegawai(item)
				if p.NIP == "" {
					continue
				}
				if p.UnitKerja == "" && namaKantor != "" {
					p.UnitKerja = namaKantor
				}
				if matchesNIPQuery(p.NIP, cleanNIP) && (matchesNameQuery(p.Nama, cleanNama) || matchesNameQuery(p.FormatNamaLengkap(), cleanNama)) {
					addCandidate(p)
				}
			}
			if len(resultMap) == 0 {
				hint = "Pegawai tidak ditemukan pada kantor terpilih. Coba ubah pilihan kantor atau masukkan NIP lengkap (18 digit) untuk mencari lintas seluruh Kementerian Perhubungan."
			}
		} else {
			// No unit selected: search core BPSDM offices concurrently in live SIK + local DB matches
			coreOffices := []struct {
				Kode string
				Nama string
			}{
				{"008001000000000", "Sekretariat Badan Pengembangan Sumber Daya Manusia Perhubungan"},
				{"008002000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Darat"},
				{"008003000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Laut"},
				{"008004000000000", "Pusat Pengembangan Sumber Daya Manusia Perhubungan Udara"},
				{"008006000000000", "Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan"},
			}

			searchedScope = "Pencarian live SIK pada 5 kantor utama BPSDM Perhubungan & basis data lokal"

			var wg sync.WaitGroup
			var mu sync.Mutex
			var collected []sikdomain.Pegawai

			for _, office := range coreOffices {
				wg.Add(1)
				go func(kode, nama string) {
					defer wg.Done()
					callCtx, cancel := context.WithTimeout(ctx, 12*time.Second)
					defer cancel()
					rawItems, err := u.soapClient.GetPegawaiPerKantor(callCtx, kode, nama)
					if err != nil {
						slog.Warn("LookupPegawaiSIK office scan failed", "kode_kantor", kode, "error", err)
						return
					}
					var matched []sikdomain.Pegawai
					for _, item := range rawItems {
						p := u.mapSOAPToPegawai(item)
						if p.NIP == "" {
							continue
						}
						if p.UnitKerja == "" {
							p.UnitKerja = nama
						}
						if p.SatuanKerja == "" {
							p.SatuanKerja = "Badan Pengembangan Sumber Daya Manusia Perhubungan"
						}
						if matchesNIPQuery(p.NIP, cleanNIP) && (matchesNameQuery(p.Nama, cleanNama) || matchesNameQuery(p.FormatNamaLengkap(), cleanNama)) {
							matched = append(matched, p)
						}
					}
					if len(matched) > 0 {
						mu.Lock()
						collected = append(collected, matched...)
						mu.Unlock()
					}
				}(office.Kode, office.Nama)
			}

			wg.Wait()
			for _, p := range collected {
				addCandidate(p)
			}

			// Also check local DB so existing employees from any Kemenhub office can be found & re-synced
			localQuery := cleanNama
			if localQuery == "" {
				localQuery = cleanNIP
			}
			if localList, _, err := u.sikRepo.FindAll(ctx, localQuery, 30, 0); err == nil {
				for _, lp := range localList {
					if matchesNIPQuery(lp.NIP, cleanNIP) && (matchesNameQuery(lp.Nama, cleanNama) || matchesNameQuery(lp.FormatNamaLengkap(), cleanNama)) {
						addCandidate(lp)
					}
				}
			}

			if len(resultMap) == 0 {
				if cleanNIP != "" {
					hint = "NIP tidak ditemukan di SIK Kemenhub. Pastikan 18 digit NIP sudah benar, atau pilih Kantor/Unit Kerja lalu cari berdasarkan Nama."
				} else {
					hint = "Pegawai tidak ditemukan di 5 kantor utama BPSDM. Untuk mencari pegawai dari unit/satker lain se-Kemenhub, masukkan NIP (18 digit) atau pilih Kantor/Unit Kerja terlebih dahulu."
				}
			} else if cleanNIP == "" {
				hint = "Menampilkan hasil dari 5 kantor utama BPSDM & data lokal. Pilih Kantor/Unit Kerja spesifik atau masukkan NIP 18 digit jika pegawai berasal dari instansi lain."
			}
		}
	}

	items := make([]sikdomain.SIKPegawaiLookupItem, 0, len(resultMap))
	for _, item := range resultMap {
		items = append(items, item)
	}

	// Sort: new employees first (not yet in app), then alphabetically by name
	sort.Slice(items, func(i, j int) bool {
		if items[i].AlreadyExists != items[j].AlreadyExists {
			return !items[i].AlreadyExists
		}
		return strings.ToLower(items[i].Pegawai.Nama) < strings.ToLower(items[j].Pegawai.Nama)
	})

	// Cap preview list to 50 items to keep payload fast and clean
	if len(items) > 50 {
		items = items[:50]
	}

	return &sikdomain.SIKPegawaiLookupResult{
		Items:         items,
		Total:         len(items),
		Source:        sourceLabel,
		SearchedScope: searchedScope,
		Hint:          hint,
	}, nil
}

// SyncPegawaiIndividual fetches and saves specific employee(s) by NIP and/or Nama from SIK into the application DB.
func (u *sikUsecase) SyncPegawaiIndividual(ctx context.Context, req sikdomain.SIKIndividualSyncRequest, triggeredByNIP, triggeredByName string) (*sikdomain.SIKIndividualSyncResult, error) {
	if u.soapClient == nil {
		return nil, fmt.Errorf("layanan SOAP SIK belum terkonfigurasi")
	}

	startTime := time.Now()
	seen := make(map[string]bool)
	var targetNIPs []string

	addNIP := func(raw string) {
		clean := strings.ReplaceAll(strings.TrimSpace(raw), " ", "")
		if clean != "" && !seen[clean] {
			seen[clean] = true
			targetNIPs = append(targetNIPs, clean)
		}
	}

	for _, n := range req.NIPs {
		addNIP(n)
	}
	addNIP(req.NIP)

	// Cache any already-fetched pegawai from lookup (used when user only supplied Nama without NIP)
	prefetched := make(map[string]sikdomain.Pegawai)
	if len(targetNIPs) == 0 {
		if strings.TrimSpace(req.Nama) == "" {
			return nil, fmt.Errorf("NIP atau Nama pegawai wajib diisi untuk sinkronisasi")
		}
		lookupRes, err := u.LookupPegawaiSIK(ctx, sikdomain.SIKPegawaiLookupRequest{
			Nama:      req.Nama,
			UnitKerja: req.UnitKerja,
		})
		if err != nil {
			return nil, err
		}
		if len(lookupRes.Items) == 0 {
			return nil, fmt.Errorf("pegawai dengan nama '%s' tidak ditemukan di SIK Kemenhub", strings.TrimSpace(req.Nama))
		}
		for _, item := range lookupRes.Items {
			addNIP(item.Pegawai.NIP)
			prefetched[item.Pegawai.NIP] = item.Pegawai
			if len(targetNIPs) >= 20 {
				break
			}
		}
	}

	if len(targetNIPs) > 20 {
		return nil, fmt.Errorf("maksimal 20 pegawai dapat disinkronkan sekaligus")
	}

	var syncedItems []sikdomain.SIKIndividualSyncItem
	var failedItems []sikdomain.SIKIndividualSyncFailedItem
	var changesLog sikdomain.ChangesLogList
	var totalInserted, totalUpdated, totalUnchanged int

	for _, nip := range targetNIPs {
		var p sikdomain.Pegawai
		raw, err := u.soapClient.GetPegawaiByNIP(ctx, nip)
		if err == nil && raw != nil {
			p = u.mapSOAPToPegawai(*raw)
			if p.NIP == "" {
				p.NIP = nip
			}
		} else if cached, ok := prefetched[nip]; ok {
			p = cached
		} else {
			failedItems = append(failedItems, sikdomain.SIKIndividualSyncFailedItem{
				NIP:    nip,
				Reason: fmt.Sprintf("Data NIP %s tidak ditemukan di SIK Kemenhub", nip),
			})
			continue
		}

		action, changedFields, saveErr := u.sikRepo.SaveWithAudit(ctx, &p)
		if saveErr != nil {
			failedItems = append(failedItems, sikdomain.SIKIndividualSyncFailedItem{
				NIP:    p.NIP,
				Nama:   p.Nama,
				Reason: fmt.Sprintf("Gagal menyimpan ke database: %v", saveErr),
			})
			continue
		}

		switch action {
		case "INSERT":
			totalInserted++
			changesLog = append(changesLog, sikdomain.SyncChangeItem{
				NIP:       p.NIP,
				Nama:      p.FormatNamaLengkap(),
				UnitKerja: p.UnitKerja,
				Action:    "INSERT",
				Details:   "Pegawai baru ditambahkan ke aplikasi via sync individu SIK",
			})
		case "UPDATE":
			totalUpdated++
			changesLog = append(changesLog, sikdomain.SyncChangeItem{
				NIP:           p.NIP,
				Nama:          p.FormatNamaLengkap(),
				UnitKerja:     p.UnitKerja,
				Action:        "UPDATE",
				ChangedFields: changedFields,
				Details:       fmt.Sprintf("Data diperbarui (%s)", strings.Join(changedFields, ", ")),
			})
		default:
			totalUnchanged++
		}

		syncedItems = append(syncedItems, sikdomain.SIKIndividualSyncItem{
			Pegawai:       p,
			Action:        action,
			ChangedFields: changedFields,
		})
	}

	if len(syncedItems) == 0 && len(failedItems) > 0 {
		return nil, fmt.Errorf("%s", failedItems[0].Reason)
	}

	sourceLabel := fmt.Sprintf("SIK Kemenhub SOAP (%s)", u.sikCfg.Username)
	status := "SUCCESS"
	if len(failedItems) > 0 {
		status = "PARTIAL"
	}

	if strings.TrimSpace(triggeredByName) == "" {
		triggeredByName = "Administrator"
	}

	msg := fmt.Sprintf(
		"Sinkronisasi pegawai selesai: %d berhasil (%d baru, %d diperbarui, %d sudah terbaru)",
		len(syncedItems), totalInserted, totalUpdated, totalUnchanged,
	)

	historyID := uuid.New().String()
	history := &sikdomain.SIKSyncHistory{
		ID:              historyID,
		SyncType:        "INDIVIDUAL",
		Status:          status,
		TriggeredByNIP:  triggeredByNIP,
		TriggeredByName: triggeredByName,
		Source:          sourceLabel,
		TargetUnits:     sikdomain.TargetUnitsList(targetNIPs),
		TotalFetched:    int64(len(syncedItems)),
		TotalInserted:   int64(totalInserted),
		TotalUpdated:    int64(totalUpdated),
		TotalUnchanged:  int64(totalUnchanged),
		TotalFailed:     int64(len(failedItems)),
		DurationMs:      time.Since(startTime).Milliseconds(),
		Message:         msg,
		ChangesLog:      changesLog,
		CreatedAt:       time.Now(),
	}
	if err := u.sikRepo.SaveSyncHistory(ctx, history); err != nil {
		slog.Warn("Failed to record individual SIK sync history", "error", err)
		historyID = ""
	}

	return &sikdomain.SIKIndividualSyncResult{
		Synced:         syncedItems,
		Failed:         failedItems,
		TotalSynced:    len(syncedItems),
		TotalInserted:  totalInserted,
		TotalUpdated:   totalUpdated,
		TotalUnchanged: totalUnchanged,
		Source:         sourceLabel,
		SyncedAt:       time.Now(),
		Message:        msg,
		HistoryID:      historyID,
	}, nil
}
