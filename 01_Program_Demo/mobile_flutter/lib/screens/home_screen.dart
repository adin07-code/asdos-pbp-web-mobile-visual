import 'package:flutter/material.dart';
import '../services/api_service.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final SiaApiService _service = SiaApiService();
  SiaSummary? _sia;
  String _tab = 'KHS';
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final data = await _service.fetchSia();
      setState(() {
        _sia = data;
        _loading = false;
      });
    } catch (_) {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final sia = _sia;
    return Scaffold(
      appBar: AppBar(
        title: const Text('SIA Mobile UMC (PBP)'),
        backgroundColor: const Color(0xFF991B1B),
        foregroundColor: Colors.white,
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _load),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : sia == null
              ? const Center(child: Text('Gagal terhubung ke server SIA.'))
              : Column(
                  children: [
                    // KTM Digital Card
                    Container(
                      margin: const EdgeInsets.all(14),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF450A0A), Color(0xFFB91C1C)],
                        ),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'KARTU MAHASISWA DIGITAL • UMC',
                            style: TextStyle(color: Color(0xFFFBBF24), fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                          const SizedBox(height: 6),
                          Text(sia.nama, style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                          Text('${sia.nim} • ${sia.prodi}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              _statBox('IPK', sia.ipk.toStringAsFixed(2)),
                              const SizedBox(width: 8),
                              _statBox('Total SKS', '${sia.totalSks}'),
                              const SizedBox(width: 8),
                              _statBox('MK ACC', '${sia.disetujui}/${sia.mataKuliah.length}'),
                            ],
                          )
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      child: SegmentedButton<String>(
                        segments: const [
                          ButtonSegment(value: 'KHS', label: Text('KHS & Nilai')),
                          ButtonSegment(value: 'KRS', label: Text('Status KRS')),
                          ButtonSegment(value: 'Jadwal', label: Text('Jadwal')),
                        ],
                        selected: {_tab},
                        onSelectionChanged: (v) => setState(() => _tab = v.first),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Expanded(
                      child: ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        itemCount: sia.mataKuliah.length,
                        itemBuilder: (ctx, i) {
                          final mk = sia.mataKuliah[i];
                          return Card(
                            margin: const EdgeInsets.only(bottom: 10),
                            child: ListTile(
                              title: Text('${mk.kode} — ${mk.nama}', style: const TextStyle(fontWeight: FontWeight.w600)),
                              subtitle: Text(
                                _tab == 'Jadwal'
                                    ? '${mk.jadwal}\n${mk.dosen}'
                                    : _tab == 'KRS'
                                        ? '${mk.dosen} • ${mk.sks} SKS'
                                        : '${mk.sks} SKS • Nilai: ${mk.nilaiAngka} (Bobot ${mk.bobot})',
                              ),
                              trailing: Chip(
                                label: Text(_tab == 'KHS' ? mk.nilaiHuruf : mk.statusKrs),
                              ),
                            ),
                          );
                        },
                      ),
                    )
                  ],
                ),
    );
  }

  Widget _statBox(String label, String val) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white12,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          children: [
            Text(label, style: const TextStyle(color: Colors.white70, fontSize: 11)),
            Text(val, style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
          ],
        ),
      ),
    );
  }
}
