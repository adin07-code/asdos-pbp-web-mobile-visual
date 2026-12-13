import 'package:flutter/material.dart';
import '../models/task_model.dart';
import '../services/api_service.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final ApiService _apiService = ApiService();
  List<TaskModel> _tasks = [];
  String _selectedPlatform = 'Semua';
  bool _isLoading = true;
  bool _isOfflineMode = false;

  @override
  void initState() {
    super.initState();
    _loadTasks();
  }

  Future<void> _loadTasks() async {
    setState(() => _isLoading = true);
    try {
      final data = await _apiService.fetchTasks();
      setState(() {
        _tasks = data;
        _isOfflineMode = false;
        _isLoading = false;
      });
    } catch (_) {
      // Fallback otomatis jika server lokal belum dinyalakan saat demo
      setState(() {
        _isOfflineMode = true;
        _isLoading = false;
        if (_tasks.isEmpty) {
          _tasks = [
            TaskModel(
              id: 1,
              judul: 'Modul 3: UI Material 3 & State Flutter',
              platform: 'Mobile',
              prioritas: 'Tinggi',
              status: 'Proses',
              deadline: '2026-10-23',
              catatan: 'Mode offline demo — nyalakan server Node.js untuk sinkronisasi live.',
            ),
          ];
        }
      });
    }
  }

  Future<void> _cycleStatus(TaskModel task) async {
    const order = ['Belum Mulai', 'Proses', 'Selesai'];
    final nextStatus = order[(order.indexOf(task.status) + 1) % order.length];
    if (!_isOfflineMode) {
      await _apiService.updateStatus(task.id, nextStatus);
      await _loadTasks();
    } else {
      setState(() {
        final idx = _tasks.indexWhere((t) => t.id == task.id);
        if (idx != -1) {
          _tasks[idx] = TaskModel(
            id: task.id,
            judul: task.judul,
            platform: task.platform,
            prioritas: task.prioritas,
            status: nextStatus,
            deadline: task.deadline,
            catatan: task.catatan,
          );
        }
      });
    }
  }

  void _openAddDialog() {
    final titleCtrl = TextEditingController();
    final noteCtrl = TextEditingController();
    String platform = 'Mobile';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(
          left: 20,
          right: 20,
          top: 20,
          bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
        ),
        child: StatefulBuilder(
          builder: (context, setModalState) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Tambah Tugas Praktikum',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: titleCtrl,
                decoration: const InputDecoration(
                  labelText: 'Judul Modul / Tugas',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                value: platform,
                decoration: const InputDecoration(
                  labelText: 'Platform',
                  border: OutlineInputBorder(),
                ),
                items: const ['Web', 'Mobile', 'Visual']
                    .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                    .toList(),
                onChanged: (v) => setModalState(() => platform = v ?? 'Mobile'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: noteCtrl,
                decoration: const InputDecoration(
                  labelText: 'Catatan Teknis',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () async {
                  if (titleCtrl.text.trim().isEmpty) return;
                  final newTask = TaskModel(
                    id: _tasks.length + 1,
                    judul: titleCtrl.text.trim(),
                    platform: platform,
                    prioritas: 'Sedang',
                    status: 'Proses',
                    deadline: DateTime.now().toIso8601String().substring(0, 10),
                    catatan: noteCtrl.text.trim(),
                  );
                  if (!_isOfflineMode) {
                    await _apiService.createTask(newTask);
                    await _loadTasks();
                  } else {
                    setState(() => _tasks.add(newTask));
                  }
                  if (mounted) Navigator.pop(ctx);
                },
                child: const Text('Simpan Tugas'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Color _platformColor(String platform) {
    switch (platform) {
      case 'Web':
        return Colors.blue;
      case 'Mobile':
        return Colors.deepPurple;
      default:
        return Colors.teal;
    }
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _selectedPlatform == 'Semua'
        ? _tasks
        : _tasks.where((t) => t.platform == _selectedPlatform).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('CampusTask Mobile (PBP)'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: 'Sinkronkan API',
            onPressed: _loadTasks,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_isOfflineMode)
            Container(
              width: double.infinity,
              color: Colors.amber.shade100,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: const Text(
                'Mode Offline: Server Node.js belum aktif. Jalankan "node server.js" untuk sinkronisasi.',
                style: TextStyle(fontSize: 12),
              ),
            ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'Semua', label: Text('Semua')),
                ButtonSegment(value: 'Web', label: Text('Web')),
                ButtonSegment(value: 'Mobile', label: Text('Mobile')),
                ButtonSegment(value: 'Visual', label: Text('Visual')),
              ],
              selected: {_selectedPlatform},
              onSelectionChanged: (selection) {
                setState(() => _selectedPlatform = selection.first);
              },
            ),
          ),
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator())
                : ListView.builder(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    itemCount: filtered.length,
                    itemBuilder: (context, index) {
                      final task = filtered[index];
                      return Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        child: ListTile(
                          title: Text(
                            task.judul,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          subtitle: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const SizedBox(height: 4),
                              Text(task.catatan.isEmpty ? '-' : task.catatan),
                              const SizedBox(height: 6),
                              Wrap(
                                spacing: 8,
                                children: [
                                  Chip(
                                    label: Text(task.platform),
                                    backgroundColor:
                                        _platformColor(task.platform).withOpacity(0.12),
                                    visualDensity: VisualDensity.compact,
                                  ),
                                  Chip(
                                    label: Text(task.status),
                                    visualDensity: VisualDensity.compact,
                                  ),
                                ],
                              ),
                            ],
                          ),
                          trailing: IconButton(
                            icon: const Icon(Icons.sync_alt),
                            tooltip: 'Ubah Status',
                            onPressed: () => _cycleStatus(task),
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openAddDialog,
        icon: const Icon(Icons.add),
        label: const Text('Tugas'),
      ),
    );
  }
}
