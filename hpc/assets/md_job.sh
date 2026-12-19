#!/bin/bash
#SBATCH -J Complex_500ns
#SBATCH -p gpu_v100_2
#SBATCH --gres=gpu:1
#SBATCH -N 1
#SBATCH --ntasks=1
#SBATCH --cpus-per-task=8
#SBATCH --mem=8G
#SBATCH -t 3-00:00:00
#SBATCH -o slurm.%j.out
#SBATCH -e slurm.%j.err
#SBATCH --mail-type=END,FAIL
#SBATCH --mail-user=YOUR_EMAIL

set -e

module purge
module load cuda-12.1.0-gcc-11.2.0-s5o57xp
source /path/to/gromacs-2024.5/bin/GMXRC

export OMP_NUM_THREADS=$SLURM_CPUS_PER_TASK
cd "$SLURM_SUBMIT_DIR"

echo "Job started: $(date)"
echo "Node: $(hostname)"
echo "GROMACS version:"
gmx --version

# Run with GPU acceleration for nonbonded interactions and PME.
# Stop before the 72-hour scheduler limit to allow checkpointing.
srun gmx mdrun \
    -deffnm md \
    -cpi md.cpt \
    -ntomp "$OMP_NUM_THREADS" \
    -pin on \
    -nb gpu \
    -pme gpu \
    -cpt 10 \
    -maxh 70 \
    -v

echo "Job ended: $(date)"
