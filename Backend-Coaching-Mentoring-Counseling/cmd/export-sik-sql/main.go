package main

import (
	"bufio"
	"context"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	sikdomain "github.com/kalanara/cmc-backend/internal/modules/sik/domain"
	sikrepo "github.com/kalanara/cmc-backend/internal/modules/sik/repository"
)

func loadEnvFile(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) != 2 {
			continue
		}
		k := strings.TrimSpace(parts[0])
		v := strings.Trim(strings.TrimSpace(parts[1]), `"'`)
		if os.Getenv(k) == "" {
			_ = os.Setenv(k, v)
		}
	}
}

func mapSOAPToPegawai(item sikrepo.SOAPItemPegawai) sikdomain.Pegawai {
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

func sqlStr(s string) string {
	escaped := strings.ReplaceAll(s, "'", "''")
	escaped = strings.ReplaceAll(escaped, "\x00", "")
	return "'" + escaped + "'"
}

func main() {
	outPath := flag.String("out", "../backups/sik_pegawai_export.sql", "Output SQL file path")
	unitsFlag := flag.String("units", "001,002,003,004,005,006,007,008,009,010,011,012,013,014,015,016,017,018,019,020,021,022,023,024,025,026,027,028,029,030", "Comma-separated SIK unit codes to query")
	workers := flag.Int("workers", 6, "Number of concurrent SOAP workers")
	flag.Parse()

	loadEnvFile(".env")
	baseURL := os.Getenv("SIK_BASE_URL")
	username := os.Getenv("SIK_USERNAME")
	password := os.Getenv("SIK_PASSWORD")

	if username == "" || password == "" {
		fmt.Fprintln(os.Stderr, "ERROR: SIK_USERNAME and SIK_PASSWORD must be set in .env or environment")
		os.Exit(1)
	}

	client := sikrepo.NewSOAPClient(baseURL, username, password)
	ctx := context.Background()

	// 1. Collect all unique kantor across unit codes
	unitCodes := strings.Split(*unitsFlag, ",")
	kantorMap := make(map[string]sikrepo.SOAPItemKantor)

	fmt.Printf("Mengambil daftar kantor dari SIK untuk %d kode unit...\n", len(unitCodes))
	for _, rawCode := range unitCodes {
		code := strings.TrimSpace(rawCode)
		if code == "" {
			continue
		}
		var list []sikrepo.SOAPItemKantor
		var err error
		for attempt := 1; attempt <= 3; attempt++ {
			callCtx, cancel := context.WithTimeout(ctx, 45*time.Second)
			list, err = client.GetListDataKantor(callCtx, code)
			cancel()
			if err == nil {
				break
			}
			time.Sleep(time.Duration(attempt) * time.Second)
		}
		if err != nil {
			fmt.Fprintf(os.Stderr, "  [WARN] unit %s gagal: %v\n", code, err)
			continue
		}
		if len(list) > 0 {
			fmt.Printf("  Unit %s: %d kantor ditemukan\n", code, len(list))
		}
		for _, k := range list {
			kk := strings.TrimSpace(k.KodeKantor)
			if kk != "" {
				kantorMap[kk] = k
			}
		}
	}

	if len(kantorMap) == 0 {
		fmt.Fprintln(os.Stderr, "ERROR: Tidak ada kantor yang berhasil diambil dari SIK.")
		os.Exit(1)
	}

	kantors := make([]sikrepo.SOAPItemKantor, 0, len(kantorMap))
	for _, k := range kantorMap {
		kantors = append(kantors, k)
	}
	sort.Slice(kantors, func(i, j int) bool {
		return kantors[i].KodeKantor < kantors[j].KodeKantor
	})

	fmt.Printf("Total %d kantor unik ditemukan. Mengambil data pegawai dengan %d worker...\n", len(kantors), *workers)

	// 2. Fetch employees per kantor concurrently
	var (
		mu         sync.Mutex
		pegawaiMap = make(map[string]sikdomain.Pegawai)
		failed     = 0
		processed  = 0
	)

	jobs := make(chan sikrepo.SOAPItemKantor, len(kantors))
	for _, k := range kantors {
		jobs <- k
	}
	close(jobs)

	var wg sync.WaitGroup
	for w := 0; w < *workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for k := range jobs {
				var items []sikrepo.SOAPItemPegawai
				var err error
				for attempt := 1; attempt <= 2; attempt++ {
					callCtx, cancel := context.WithTimeout(ctx, 60*time.Second)
					items, err = client.GetPegawaiPerKantor(callCtx, k.KodeKantor, "")
					cancel()
					if err == nil {
						break
					}
					time.Sleep(time.Duration(attempt) * time.Second)
				}

				mu.Lock()
				processed++
				if err != nil {
					failed++
					fmt.Fprintf(os.Stderr, "  [WARN] (%d/%d) Kantor %s (%s) gagal: %v\n", processed, len(kantors), k.KodeKantor, k.NamaKantor, err)
				} else {
					for _, raw := range items {
						p := mapSOAPToPegawai(raw)
						if p.NIP != "" {
							pegawaiMap[p.NIP] = p
						}
					}
					if processed%25 == 0 || processed == len(kantors) {
						fmt.Printf("  Progress: %d/%d kantor selesai (%d pegawai unik terkumpul)\n", processed, len(kantors), len(pegawaiMap))
					}
				}
				mu.Unlock()
			}
		}()
	}
	wg.Wait()

	// 3. Sort employees by NIP for deterministic SQL output
	nips := make([]string, 0, len(pegawaiMap))
	for nip := range pegawaiMap {
		nips = append(nips, nip)
	}
	sort.Strings(nips)

	if err := os.MkdirAll(filepath.Dir(*outPath), 0o755); err != nil {
		fmt.Fprintf(os.Stderr, "ERROR: gagal membuat direktori output: %v\n", err)
		os.Exit(1)
	}

	f, err := os.Create(*outPath)
	if err != nil {
		fmt.Fprintf(os.Stderr, "ERROR: gagal membuat file output: %v\n", err)
		os.Exit(1)
	}
	defer f.Close()

	bw := bufio.NewWriterSize(f, 256*1024)
	fmt.Fprintf(bw, "-- SIK Kemenhub Pegawai Export for PostgreSQL\n")
	fmt.Fprintf(bw, "-- Generated at: %s\n", time.Now().Format(time.RFC3339))
	fmt.Fprintf(bw, "-- Total Kantor: %d (Failed: %d) | Total Pegawai: %d\n\n", len(kantors), failed, len(nips))
	fmt.Fprintf(bw, "BEGIN;\n\n")

	for _, nip := range nips {
		p := pegawaiMap[nip]
		fmt.Fprintf(bw,
			`INSERT INTO sik_pegawai (nip, nama, gelar_depan, gelar_belakang, tempat_lahir, tanggal_lahir, jenis_kelamin, agama, status_perkawinan, email_dinas, email_pribadi, no_hp, status_kepegawaian, pangkat, golongan_ruang, jabatan, jenis_jabatan, eselon, unit_kerja, sub_unit_kerja, sub_unit_kerja_kode, satuan_kerja, instansi_induk, lokasi_kerja, pendidikan_terakhir, jurusan, nama_sekolah, tahun_lulus, foto_url, atasan_langsung_nip, atasan_langsung_nama, atasan_langsung_jabatan, masa_kerja_tahun, masa_kerja_bulan, created_at, updated_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %d, %s, %s, %s, %s, %d, %d, NOW(), NOW()) ON CONFLICT (nip) DO UPDATE SET nama = EXCLUDED.nama, tempat_lahir = EXCLUDED.tempat_lahir, tanggal_lahir = EXCLUDED.tanggal_lahir, jenis_kelamin = EXCLUDED.jenis_kelamin, email_dinas = EXCLUDED.email_dinas, no_hp = EXCLUDED.no_hp, status_kepegawaian = EXCLUDED.status_kepegawaian, pangkat = EXCLUDED.pangkat, golongan_ruang = EXCLUDED.golongan_ruang, jabatan = EXCLUDED.jabatan, jenis_jabatan = EXCLUDED.jenis_jabatan, eselon = EXCLUDED.eselon, unit_kerja = EXCLUDED.unit_kerja, sub_unit_kerja = EXCLUDED.sub_unit_kerja, sub_unit_kerja_kode = EXCLUDED.sub_unit_kerja_kode, satuan_kerja = EXCLUDED.satuan_kerja, instansi_induk = EXCLUDED.instansi_induk, pendidikan_terakhir = EXCLUDED.pendidikan_terakhir, foto_url = EXCLUDED.foto_url, updated_at = NOW();`+"\n",
			sqlStr(p.NIP),
			sqlStr(p.Nama),
			sqlStr(p.GelarDepan),
			sqlStr(p.GelarBelakang),
			sqlStr(p.TempatLahir),
			sqlStr(p.TanggalLahir),
			sqlStr(p.JenisKelamin),
			sqlStr(p.Agama),
			sqlStr(p.StatusPerkawinan),
			sqlStr(p.EmailDinas),
			sqlStr(p.EmailPribadi),
			sqlStr(p.NoHP),
			sqlStr(p.StatusKepegawaian),
			sqlStr(p.Pangkat),
			sqlStr(p.GolonganRuang),
			sqlStr(p.Jabatan),
			sqlStr(p.JenisJabatan),
			sqlStr(p.Eselon),
			sqlStr(p.UnitKerja),
			sqlStr(p.SubUnitKerja),
			sqlStr(p.SubUnitKerjaKode),
			sqlStr(p.SatuanKerja),
			sqlStr(p.InstansiInduk),
			sqlStr(p.LokasiKerja),
			sqlStr(p.PendidikanTerakhir),
			sqlStr(p.Jurusan),
			sqlStr(p.NamaSekolah),
			p.TahunLulus,
			sqlStr(p.FotoURL),
			sqlStr(p.AtasanLangsungNIP),
			sqlStr(p.AtasanLangsungNama),
			sqlStr(p.AtasanLangsungJabatan),
			p.MasaKerjaTahun,
			p.MasaKerjaBulan,
		)
	}

	fmt.Fprintf(bw, "\nCOMMIT;\n")
	if err := bw.Flush(); err != nil {
		fmt.Fprintf(os.Stderr, "ERROR: gagal menulis file output: %v\n", err)
		os.Exit(1)
	}

	absOut, _ := filepath.Abs(*outPath)
	fmt.Printf("SELESAI! %d pegawai berhasil diekspor ke: %s\n", len(nips), absOut)
}
