import 'package:flutter/material.dart';
import '../services/api_service.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final SiaApiService _api = SiaApiService();
  final _userCtrl = TextEditingController(text: '230511007');
  final _passCtrl = TextEditingController(text: 'mhs123');
  final _namaCtrl = TextEditingController();

  UserModel? _currentUser;
  SiaSummary? _sia;
  bool _isRegisterMode = false;
  bool _loading = false;
  String? _error;
  int _navIndex = 0;

  Future<void> _submitAuth() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final user = _isRegisterMode
          ? await _api.register(
              username: _userCtrl.text.trim(),
              password: _passCtrl.text,
              nama: _namaCtrl.text.trim(),
            )
          : await _api.login(_userCtrl.text.trim(), _passCtrl.text);
      final sia = await _api.fetchSia();
      setState(() {
        _currentUser = user;
        _sia = sia;
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString().replaceFirst('Exception: ', '');
        _loading = false;
      });
    }
  }

  void _logout() {
    setState(() {
      _currentUser = null;
      _sia = null;
      _navIndex = 0;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_currentUser == null) {
      return Scaffold(
        backgroundColor: const Color(0xFF7F1D1D),
        body: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Card(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text(
                      'SIA Mobile UMC',
                      style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: Color(0xFF991B1B)),
                    ),
                    const SizedBox(height: 12),
                    SegmentedButton<bool>(
                      segments: const [
                        ButtonSegment(value: false, label: Text('Masuk')),
                        ButtonSegment(value: true, label: Text('Daftar Akun')),
                      ],
                      selected: {_isRegisterMode},
                      onSelectionChanged: (s) => setState(() => _isRegisterMode = s.first),
                    ),
                    const SizedBox(height: 14),
                    if (_isRegisterMode) ...[
                      TextField(
                        controller: _namaCtrl,
                        decoration: const InputDecoration(labelText: 'Nama Lengkap', border: OutlineInputBorder()),
                      ),
                      const SizedBox(height: 10),
                    ],
                    TextField(
                      controller: _userCtrl,
                      decoration: const InputDecoration(labelText: 'NIM / Username', border: OutlineInputBorder()),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: _passCtrl,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder()),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 10),
                      Text(_error!, style: const TextStyle(color: Colors.red)),
                    ],
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        style: FilledButton.styleFrom(backgroundColor: const Color(0xFFB91C1C)),
                        onPressed: _loading ? null : _submitAuth,
                        child: Text(_isRegisterMode ? 'Daftar & Masuk' : 'Masuk SIA Mobile'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    }

    final user = _currentUser!;
    final sia = _sia;
    return Scaffold(
      appBar: AppBar(
        title: const Text('SIA Mobile UMC'),
        backgroundColor: const Color(0xFF991B1B),
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: 'Logout',
            onPressed: _logout,
          ),
        ],
      ),
      body: _navIndex == 2
          ? Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Card(
                    child: ListTile(
                      leading: const CircleAvatar(backgroundColor: Color(0xFF991B1B), child: Icon(Icons.person, color: Colors.white)),
                      title: Text(user.nama, style: const TextStyle(fontWeight: FontWeight.bold)),
                      subtitle: Text('${user.username} • ${user.role.toUpperCase()}\n${user.prodi}'),
                    ),
                  ),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(backgroundColor: const Color(0xFF7F1D1D)),
                    onPressed: _logout,
                    icon: const Icon(Icons.logout),
                    label: const Text('Logout / Keluar Akun'),
                  ),
                ],
              ),
            )
          : sia == null
              ? const Center(child: CircularProgressIndicator())
              : Column(
                  children: [
                    Container(
                      margin: const EdgeInsets.all(14),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(colors: [Color(0xFF450A0A), Color(0xFFB91C1C)]),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${user.role.toUpperCase()} DIGITAL CARD • UMC',
                            style: const TextStyle(color: Color(0xFFFBBF24), fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                          const SizedBox(height: 6),
                          Text(user.nama, style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                          Text('${user.username} • ${user.prodi}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
                          const SizedBox(height: 10),
                          Text(
                            'IPK: ${sia.ipk.toStringAsFixed(2)}  •  SKS: ${sia.totalSks}  •  ACC: ${sia.disetujui}/${sia.mataKuliah.length}',
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        itemCount: sia.mataKuliah.length,
                        itemBuilder: (ctx, i) {
                          final mk = sia.mataKuliah[i];
                          return Card(
                            margin: const EdgeInsets.only(bottom: 8),
                            child: ListTile(
                              title: Text('${mk.kode} — ${mk.nama}', style: const TextStyle(fontWeight: FontWeight.w600)),
                              subtitle: Text(_navIndex == 0 ? '${mk.sks} SKS • Nilai ${mk.nilaiAngka}' : '${mk.jadwal}\n${mk.statusKrs}'),
                              trailing: Chip(label: Text(_navIndex == 0 ? mk.nilaiHuruf : mk.statusKrs)),
                            ),
                          );
                        },
                      ),
                    ),
                  ],
                ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _navIndex,
        onDestinationSelected: (idx) => setState(() => _navIndex = idx),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.school), label: 'KHS'),
          NavigationDestination(icon: Icon(Icons.list_alt), label: 'KRS'),
          NavigationDestination(icon: Icon(Icons.person), label: 'Akun'),
        ],
      ),
    );
  }
}
