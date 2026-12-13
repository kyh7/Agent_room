#include <libproc.h>
#include <mach/mach_time.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/resource.h>
#include <time.h>
#include <unistd.h>
int main(int argc, char **argv) {
  if (argc != 4 || atoi(argv[1]) < 1 || atoi(argv[2]) < 1 || atoi(argv[3]) < 1) {
    fprintf(stderr, "usage: sample seconds bule_pid node_pid\n");
    return 2;
  }
  // CPU counters use Mach ticks. Use the same active uptime for the interval denominator.
  mach_timebase_info_data_t b;
  mach_timebase_info(&b);
  printf("seconds,pid,cpu_seconds,footprint_bytes,interrupt_wakeups,idle_wakeups,energy_nj,logical_"
         "writes,reads,writes,cycles,instructions\n");
  double start = clock_gettime_nsec_np(CLOCK_UPTIME_RAW) * 1e-9;
  for (;;) {
    double t = clock_gettime_nsec_np(CLOCK_UPTIME_RAW) * 1e-9 - start;
    for (int k = 2; k < argc; k++) {
      struct rusage_info_v6 a = {0};
      int pid = atoi(argv[k]);
      if (proc_pid_rusage(pid, RUSAGE_INFO_V6, (rusage_info_t *)&a)) {
        perror("proc_pid_rusage");
        return 1;
      }
      printf("%.6f,%d,%.9f,%llu,%llu,%llu,%llu,%llu,%llu,%llu,%llu,%llu\n", t, pid,
             (a.ri_user_time + a.ri_system_time) * (1e-9 * b.numer / b.denom), a.ri_phys_footprint,
             a.ri_interrupt_wkups, a.ri_pkg_idle_wkups, a.ri_energy_nj, a.ri_logical_writes,
             a.ri_diskio_bytesread, a.ri_diskio_byteswritten, a.ri_cycles, a.ri_instructions);
    }
    fflush(stdout);
    if (t >= atoi(argv[1]))
      break;
    sleep(1);
  }
}
